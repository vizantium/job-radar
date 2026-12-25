import {client, getAllActiveUsers, getUnsentVacancies, saveVacancies} from "./db.ts";
import {getVacancy} from "./scraper.ts";
import {postVacancyTg} from "./telegram.ts";
import {describeError, logger} from "./logger.ts";

const main = async () => {
    await client.connect()
    const vacancies = await getVacancy()
    logger.info(`${vacancies.length} vacancies was scrapped`)
    await saveVacancies(vacancies)
    const users = await getAllActiveUsers()
    for (const user of users) {
        const rows = await getUnsentVacancies(user)
        logger.info(`unsent vacancies: ${rows.length} for user: ${user.chat_id}`)
        if (rows.length > 0) {
            await postVacancyTg(rows, user.chat_id)
        }
    }
    if (process.env.HEALTHCHECK_URL) {
        await fetch(process.env.HEALTHCHECK_URL)
    }
}

main().catch((err) => {
    const message = err instanceof Error ? err.message : err.toString()
    const root = describeError(err)
    logger.error(message === root ? message : `${message} <- ${root}`)
    process.exitCode = 1
}).finally(async () => {
        await client.end()
    }
)
