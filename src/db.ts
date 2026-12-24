import {Client} from "pg";
import type {Subscriber, TelegramUser, Vacancy, VacancyHTML} from "./types.ts";

export const client = new Client({
    user: process.env.POSTGRES_USER,
    password: process.env.POSTGRES_PASSWORD,
    host: process.env.POSTGRES_HOST,
    port: 5432,
    database: process.env.POSTGRES_DB,
})

export const saveVacancies = async (vacancies: VacancyHTML[]) => {
    for (const vacancy of vacancies) {
        await client.query('INSERT INTO jobs (vacancy_id, url, title) VALUES ($1, $2, $3) ON CONFLICT (vacancy_id) DO UPDATE SET last_seen_at = NOW(), title = EXCLUDED.title, url = EXCLUDED.url',
            [vacancy.vacancy_id, vacancy.link, vacancy.title]);
    }
}

export const getAllActiveUsers = async (): Promise<Subscriber[]> => {
    const rows = await client.query('SELECT * FROM subscribers WHERE active IS TRUE')
    return rows.rows
}

export const markAsSent = async (vacancy_id: string, chat_id: string) => {
    await client.query('INSERT INTO deliveries (chat_id, vacancy_id) VALUES ($1, $2)', [chat_id, vacancy_id])
}

export const getUnsentVacancies = async (user: Subscriber): Promise<Vacancy[]> => {
    const rows = await client.query('SELECT url, title, vacancy_id, first_seen_at FROM jobs WHERE vacancy_id NOT IN (SELECT vacancy_id FROM deliveries WHERE chat_id = $1) AND first_seen_at > $2', [user.chat_id, user.subscribed_at])
    return rows.rows
}

export const getLatestVacancies = async (user: {chat_id : string | number}): Promise<Vacancy[]> => {
    const rows = await client.query('SELECT url, title, vacancy_id, first_seen_at FROM jobs WHERE vacancy_id NOT IN (SELECT vacancy_id FROM deliveries WHERE chat_id = $1) ORDER BY first_seen_at DESC LIMIT 5', [user.chat_id])
    return rows.rows
}

export const addNewUser = async (user: TelegramUser): Promise<void> => {
    await client.query('INSERT INTO subscribers (chat_id, username, first_name) VALUES ($1, $2, $3) ON CONFLICT (chat_id) DO UPDATE SET active = true, subscribed_at = now()', [user.message.chat.id, user.message.chat?.username, user.message.chat.first_name])
}

export const deleteUser = async (user: TelegramUser): Promise<void> => {
    await client.query('UPDATE subscribers SET active = false, unsubscribed_at = now() WHERE chat_id = $1', [user.message.chat.id])
}