import * as cheerio from 'cheerio';
import {setTimeout} from 'node:timers/promises';
import {Client} from "pg";


type vacancyHTML = { title: string, vacancy_id: string, link: string }

type vacancy = { url: string, title: string, vacancy_id: string }

const baseUrl = 'https://www.rabota.md'

const client = new Client({
    user: process.env.POSTGRES_USER,
    password: process.env.POSTGRES_PASSWORD,
    host: 'localhost',
    port: 5432,
    database: process.env.POSTGRES_DB,
})

const getVacancyFetch = async (page: string | number) => {
    const response = await fetch(`https://www.rabota.md/ru/vacancies/category/it/${page}`, {
        method: "POST",
        signal: AbortSignal.timeout(30000)
    })
    if (!response.ok) {
        throw new Error(`error on ${page} page with status ${response.status}`);
    }
    const data = await response.json();
    if (!data.success) {
        throw new Error(`error on ${page} page with status ${response.status} and success:false`);
    }
    return data.data;
}

async function getVacancy() {
    const data = await getVacancyFetch(1);
    let vacancyList = [];

    const getVacancies = (data): vacancyHTML[] => {
        const $ = cheerio.load(data);
        let vacancyhtml: vacancyHTML[] = [];
        $('.vacancyRow').map((index, el) => {
            const link = $(el).find('a[title]')
            vacancyhtml.push({
                title: link.attr('title').trim(),
                vacancy_id: $(el).attr('id').slice(6),
                link: new URL(link.attr('href'), baseUrl).href,
            })
        }).get();
        $('.vacancyCardItem').map((index, el) => {
            const link = $(el).find('.vacancyShowPopup')
            const url = new URL(link.attr('href'), baseUrl).href
            vacancyhtml.push({
                title: link.find('span').text().trim(),
                vacancy_id: url.match(/\/(\d+)$/)?.[1] ?? url,
                link: url,
            })
        }).get()
        return vacancyhtml;
    }
    vacancyList.push(...getVacancies(data.content))
    let countIterations = Math.ceil(data.vacanciesCount / 100)
    for (let i = 1; i < countIterations; i++) {
        const data = await setTimeout(1000, await getVacancyFetch(i + 1));

        vacancyList.push(...getVacancies(data.content))
    }

    if (vacancyList.length !== new Set(vacancyList.map((v) => v.link)).size) {
        console.warn('vacancy list has duplicates')
    }
    if (vacancyList.length < data.vacanciesCount * 0.7) {
        console.warn(`vacancy length less than 70%, was collect ${vacancyList.length} vacancies from ${data.vacanciesCount}`)
    }
    return vacancyList;

}

const postVacancyTg = async (vacancyList: vacancy[]) => {
    const fetchVacancyTg = async (vacancy: vacancy) => {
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
        await client.query('UPDATE jobs SET sent_at = NOW() where vacancy_id = $1', [vacancy.vacancy_id])
    }
    for (const vacancy of vacancyList) {
        await fetchVacancyTg(vacancy)
        await setTimeout(1300)
    }
}

const main = async () => {
    await client.connect()
    const vacancies = await getVacancy()
    for (const vacancy of vacancies) {
        await client.query('INSERT INTO jobs (vacancy_id, url, title) VALUES ($1, $2, $3) ON CONFLICT (vacancy_id) DO UPDATE SET last_seen_at = NOW(), title = EXCLUDED.title, url = EXCLUDED.url',
            [vacancy.vacancy_id, vacancy.link, vacancy.title]);
    }
    const rows = await client.query('SELECT url, title, vacancy_id FROM jobs WHERE sent_at IS NULL')
    if (rows.rows.length > 0) {
        await postVacancyTg(rows.rows)
    }
}

main().catch((err) => {
    console.error(err)
    process.exitCode = 1
}).finally(async () => {
        await client.end()
    }
)
