import {setTimeout} from "node:timers/promises";
import type {Vacancy} from "./types.ts";
import {markAsSent} from "./db.ts";
import {logger} from "./logger.ts";

export const postVacancyTg = async (vacancyList: Vacancy[]) => {
    const fetchVacancyTg = async (vacancy: Vacancy) => {
        const response = await fetch(`https://api.telegram.org/bot${process.env.TELEGRAM_TOKEN}/sendMessage`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                chat_id: process.env.TELEGRAM_CHAT_ID,
                text: `You have new vacancy: \n${vacancy.title}\n${vacancy.url}`
            })
        })
        const data = await response.json();
        if (!response.ok || !data.ok) {
            throw new Error(`error ${data.description} from telegram sendMessage with status ${data.error_code}`);
        }
        await markAsSent(vacancy.vacancy_id)
    }
    for (const [index, vacancy] of vacancyList.entries()) {
        await fetchVacancyTg(vacancy)
        logger.info(`${index + 1}/${vacancyList.length} vacancy ${vacancy.title} with id ${vacancy.vacancy_id} was sent`)
        await setTimeout(1300)
    }
}