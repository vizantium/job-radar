import {client, getUnsentVacancies, isDbEmpty, markAllAsSent, saveVacancies} from "./db.ts";
import {getVacancy} from "./scraper.ts";
import {postVacancyTg} from "./telegram.ts";

const main = async () => {
    await client.connect()
    const vacancies = await getVacancy()
    console.log(`${vacancies.length} vacancies was scrapped`)
    const emptyDb = await isDbEmpty()
    await saveVacancies(vacancies)
    if (emptyDb) {
        await markAllAsSent()
        console.log('first start was successfully')
    } else {
        const rows = await getUnsentVacancies()
        if (rows.length > 0) {
            await postVacancyTg(rows)
        }
        console.log(`unsent vacancies: ${rows.length}`)
    }
}

main().catch((err) => {
    console.error(err)
    process.exitCode = 1
}).finally(async () => {
        await client.end()
    }
)
