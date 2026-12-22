export type VacancyHTML = { title: string, vacancy_id: string, link: string }

export type Vacancy = { url: string, title: string, vacancy_id: string }

export type Subscriber = {
    chat_id: string,
    active: boolean,
    username: string | null,
    first_name: string ,
    subscribed_at: number
    unsubscribed_at: number | null
}