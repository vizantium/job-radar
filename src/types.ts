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

export type TelegramUpdate = {
    ok: boolean
    result: TelegramUser[]
}

export type TelegramUser = {
    update_id: number
    message: {
        message_id: number
        from: {
            id: number
            is_bot: boolean
            first_name: string
            username: string
            language_code: string
        }
        chat: {
            id: number
            first_name: string
            username: string
            type: string
        }
        date: number;
        text: string
        entities: {
            offset: number
            length: number
            type: string
        }[]
    }
}