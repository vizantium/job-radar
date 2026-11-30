import * as cheerio from 'cheerio';
import {setTimeout} from "node:timers/promises";
import type {VacancyHTML} from "./types.ts";
import {baseUrl} from "./config.ts";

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

export async function getVacancy() {
    const data = await getVacancyFetch(1);
    let vacancyList: VacancyHTML[] = [];

    const getVacancies = (data: string): VacancyHTML[] => {
        const $ = cheerio.load(data);
        let vacancyhtml: VacancyHTML[] = [];
        $('.vacancyRow').each((index, el) => {
            const link = $(el).find('a[title]')
            const rawTitle = link.attr('title')
            const rawVacancy_id = $(el).attr('id')
            const rawLink = link.attr('href')
            if (!rawTitle || !rawVacancy_id || !rawLink) {
                console.warn(`vacancy ${rawTitle || rawVacancy_id || rawLink} skipped: missing title, id or link`)
                return;
            }
            vacancyhtml.push({
                title: rawTitle.trim(),
                vacancy_id: rawVacancy_id.slice(6),
                link: new URL(rawLink, baseUrl).href,
            })
        });
        $('.vacancyCardItem').each((index, el) => {
            const link = $(el).find('.vacancyShowPopup')
            const rawLink = link.attr('href')
            const title = link.find('span').text().trim()
            if (!rawLink) {
                console.warn(`vacancy ${title} skipped: missing link`)
                return;
            }
            const url = new URL(rawLink, baseUrl).href
            vacancyhtml.push({
                title,
                vacancy_id: url.match(/\/(\d+)$/)?.[1] ?? url,
                link: url,
            })
        })
        return vacancyhtml;
    }
    vacancyList.push(...getVacancies(data.content))
    let countIterations = Math.ceil(data.vacanciesCount / 100)
    for (let i = 1; i < countIterations; i++) {
        //запрос await внутри setTimeout может вызвать непойманную ошибку при падении запроса, надо писать await запрос и после только await setTimeout
        const data = await getVacancyFetch(i + 1)
        await setTimeout(1000);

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