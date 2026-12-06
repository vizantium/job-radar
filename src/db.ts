import {Client} from "pg";
import type {Vacancy, VacancyHTML} from "./types.ts";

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

export const isDbEmpty = async () => {
    const rows = await client.query('SELECT 1 as row FROM jobs LIMIT 1')
    if (rows.rows.length === 0) {
        return true
    } else return false
}

export const markAllAsSent = async () => {
    await client.query('UPDATE jobs SET sent_at = NOW() WHERE sent_at IS NULL')
}

export const markAsSent = async (vacancy_id: string) => {
    await client.query('UPDATE jobs SET sent_at = NOW() where vacancy_id = $1', [vacancy_id])
}

export const getUnsentVacancies = async (): Promise<Vacancy[]> => {
    const rows = await client.query('SELECT url, title, vacancy_id FROM jobs WHERE sent_at IS NULL')
    return rows.rows
}