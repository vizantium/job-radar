import {client, getUnsentVacancies, saveVacancies} from "./db.ts";
import {getVacancy} from "./scraper.ts";
import {postVacancyTg} from "./telegram.ts";

const main = async () => {
    await client.connect()
    const vacancies = await getVacancy()
    await saveVacancies(vacancies)

    const rows = await getUnsentVacancies()
    if (rows.length > 0) {
        await postVacancyTg(rows)
    }
}

main().catch((err) => {
    console.error(err)
    process.exitCode = 1
}).finally(async () => {
        await client.end()
    }
)
