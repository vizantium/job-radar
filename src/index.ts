import {client, getUnsentVacancies, isDbEmpty, markAllAsSent, saveVacancies} from "./db.ts";
import {getVacancy} from "./scraper.ts";
import {postVacancyTg} from "./telegram.ts";
import {describeError, logger} from "./logger.ts";

const main = async () => {
    await client.connect()
    const vacancies = await getVacancy()
    logger.info(`${vacancies.length} vacancies was scrapped`)
    const emptyDb = await isDbEmpty()
    await saveVacancies(vacancies)
    if (emptyDb) {
        await markAllAsSent()
        logger.info('first start was successfully')
    } else {
        const rows = await getUnsentVacancies()
        if (rows.length > 0) {
            await postVacancyTg(rows)
        }
        logger.info(`unsent vacancies: ${rows.length}`)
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
