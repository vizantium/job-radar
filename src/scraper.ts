import * as cheerio from 'cheerio';
import { chromium, type Page } from 'playwright';
import { setTimeout } from 'node:timers/promises';
import type { VacancyHTML } from './types.ts';
import { baseUrl } from './config.ts';

const CATEGORY_URL = 'https://www.rabota.md/ru/vacancies/category/it';


const getVacancyFetch = async (page: Page, pageNumber: number) => {
    const result = await page.evaluate(async (url) => {
        const headers: Record<string, string> = { 'X-Requested-With': 'XMLHttpRequest' };
        const csrf = document.querySelector<HTMLMetaElement>('meta[name="csrf-token"]')?.content;
        if (csrf) headers['X-CSRF-TOKEN'] = csrf;

        const res = await fetch(url, {
            method: 'POST',
            headers,
            signal: AbortSignal.timeout(30000),
        });
        return { ok: res.ok, status: res.status, waf: res.headers.get('x-amzn-waf-action'), text: await res.text() };
        }, `${CATEGORY_URL}/${pageNumber}`);

    if (!result.ok) {
        throw new Error(`error on ${pageNumber} page with status ${result.status}: ${result.text.slice(0, 200)}`);
    }
    console.log(pageNumber, result.status, result.text.length, result.text.slice(0, 300));
    if (!result.text) {
        throw new Error(`empty response on ${pageNumber} page, status ${result.status}`);
    }
    const data = JSON.parse(result.text);
    if (!data.success) {
        throw new Error(`error on ${pageNumber} page with status ${result.status} and success:false`);
    }
    return data.data;
};

const getVacancies = (html: string): VacancyHTML[] => {
    const $ = cheerio.load(html);
    const vacancyhtml: VacancyHTML[] = [];

    $('.vacancyRow').each((_, el) => {
        const link = $(el).find('a[title]');
        const rawTitle = link.attr('title');
        const rawVacancy_id = $(el).attr('id');
        const rawLink = link.attr('href');
        if (!rawTitle || !rawVacancy_id || !rawLink) {
            console.warn(`vacancy ${rawTitle || rawVacancy_id || rawLink} skipped: missing title, id or link`);
            return;
        }
        vacancyhtml.push({
            title: rawTitle.trim(),
            vacancy_id: rawVacancy_id.slice(6),
            link: new URL(rawLink, baseUrl).href,
        });
    });

    $('.vacancyCardItem').each((_, el) => {
        const link = $(el).find('.vacancyShowPopup');
        const rawLink = link.attr('href');
        const title = link.find('span').text().trim();
        if (!rawLink) {
            console.warn(`vacancy ${title} skipped: missing link`);
            return;
        }
        const url = new URL(rawLink, baseUrl).href;
        vacancyhtml.push({
            title,
            vacancy_id: url.match(/\/(\d+)$/)?.[1] ?? url,
            link: url,
        });
    });

    return vacancyhtml;
};

export async function getVacancy() {
    const browser = await chromium.launch({ headless: true });
    try {
        const page = await browser.newPage();
        await page.goto(CATEGORY_URL, { waitUntil: 'domcontentloaded', timeout: 30000 });
        try {
            await page.locator('.vacancyRow, .vacancyCardItem').first().waitFor({ timeout: 30000 });
        } catch (e) {
            console.log('url:', page.url());
            console.log('title:', await page.title());
            console.log('body:', (await page.locator('body').innerText()).slice(0, 500));
            await page.screenshot({ path: '/tmp/debug.png', fullPage: true });
            throw e;
        }
        console.log('landed on:', page.url(), await page.title());
        const data = await getVacancyFetch(page, 1);
        const vacancyList: VacancyHTML[] = [...getVacancies(data.content)];

        const countIterations = Math.ceil(data.vacanciesCount / 100);
        for (let i = 1; i < countIterations; i++) {
            const pageData = await getVacancyFetch(page, i + 1);
            await setTimeout(1000);
            vacancyList.push(...getVacancies(pageData.content));
        }

        if (vacancyList.length !== new Set(vacancyList.map((v) => v.link)).size) {
            console.warn('vacancy list has duplicates');
        }
        if (vacancyList.length < data.vacanciesCount * 0.7) {
            console.warn(`vacancy length less than 70%, was collect ${vacancyList.length} vacancies from ${data.vacanciesCount}`);
        }
        return vacancyList;
    } finally {
        await browser.close();
    }
}