import {setTimeout} from "node:timers/promises";
import type {Vacancy} from "./types.ts";
import {deleteUser, markAsSent} from "./db.ts";
import {logger} from "./logger.ts";

export const postVacancyTg = async (vacancyList: Vacancy[], chat_id: string) => {
    const fetchVacancyTg = async (vacancy: Vacancy, index: number) => {
        try {
            const response = await fetch(`https://api.telegram.org/bot${process.env.TELEGRAM_TOKEN}/sendMessage`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    chat_id: chat_id,
                    text: `You have new vacancy: \n${vacancy.title}\n${vacancy.url}`
                })
            })

            const data = await response.json();
            if (!response.ok || !data.ok) {
                if (data.error_code === 403) {
                    await deleteUser(chat_id)
                }
                throw new Error(`error ${data.description} from telegram sendMessage with status ${data.error_code}`);
            }
            await markAsSent(vacancy.vacancy_id, chat_id)
            logger.info(`${index + 1}/${vacancyList.length} vacancy ${vacancy.title} with id ${vacancy.vacancy_id} was sent`)

        } catch (error) {
            logger.error(error);
        }
    }
    for (const [index, vacancy] of vacancyList.entries()) {
        await fetchVacancyTg(vacancy, index)
        await setTimeout(1300)
    }
}

export const sendMessage = async (message: string, chat_id: string | number) => {
    const response = await fetch(`https://api.telegram.org/bot${process.env.TELEGRAM_TOKEN}/sendMessage`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({
            chat_id: chat_id,
            text: message
        })
    })

    const data = await response.json();
    if (!response.ok || !data.ok) {
        throw new Error(`error ${data.description} from telegram sendMessage with status ${data.error_code}`);
    }
}