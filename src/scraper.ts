import * as cheerio from 'cheerio';
import {setTimeout} from "node:timers/promises";
import type {VacancyHTML} from "./types.ts";
import {baseUrl} from "./config.ts";
import { ProxyAgent, fetch } from 'undici'
import {describeError, logger} from "./logger.ts";

const dispatcher = new ProxyAgent(process.env.PROXY_URL!)

const MAX_ATTEMPTS = 5

const getVacancyFetch = async (page: string | number) => {
    let response
    let lastError: unknown
    let text

    for (let i = 0; i < MAX_ATTEMPTS; i++) {
        if (i > 0) await setTimeout(1000)
        try {
            response = await fetch(`https://www.rabota.md/ru/vacancies/category/it/${page}`, {
                dispatcher,
                method: "POST",
                signal: AbortSignal.timeout(30000),
            })
            text = await response.text()
            if (response.status !== 403 && response.status !== 202) {
                break
            }
        } catch (error) {
            lastError = error
            logger.warn(`page: ${page}, attempt: ${i + 1}, ${describeError(error)}`)
        }
    }
    if (!text || !response) {
        throw new Error(`no response for page ${page} after 5 attempts`, { cause: lastError });
    }
    const waf = response.headers.get('x-amzn-waf-action')
    if (waf) {
        throw new Error(`WAF action ${waf} on ${page} page with status ${response.status}`);
    }
    if (!response.ok) {
        throw new Error(`error on ${page} page with status ${response.status}`);
    }
    if (response.status !== 200) {
        throw new Error(`response status ${response.status} on ${page} page`);
    }
    if (!text) {
        throw new Error(`error on ${page}, body dont has Json`);
    }
    const data = JSON.parse(text)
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
                logger.warn(`vacancy ${rawTitle || rawVacancy_id || rawLink} skipped: missing title, id or link`)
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
        logger.warn('vacancy list has duplicates')
    }
    if (vacancyList.length < data.vacanciesCount * 0.7) {
        logger.warn(`vacancy length less than 70%, was collect ${vacancyList.length} vacancies from ${data.vacanciesCount}`)
    }
    return vacancyList;
}