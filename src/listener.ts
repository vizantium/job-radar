import {logger} from "./logger.ts";
import {setTimeout} from "node:timers/promises";
import type {TelegramUpdate} from "./types.ts";
import {addNewUser, client, deleteUser, getLatestVacancies} from "./db.ts";
import {postVacancyTg, sendMessage} from "./telegram.ts";

const listener = async () => {
    await client.connect()

    let lastUpdateId: number = 0
    while (true) {
        try {
            const response = await fetch(`https://api.telegram.org/bot${process.env.TELEGRAM_TOKEN}/getUpdates?timeout=30&offset=${lastUpdateId + 1}`, {
                method: "GET",
            });
            const data: TelegramUpdate = await response.json();
            if (!response.ok || !data.ok) {
                throw new Error("Unable to get updates from telegram.");
            }
            for (const telegramUser of data.result) {
                try {
                    if(telegramUser.message?.text == '/start') {
                        await addNewUser(telegramUser)
                        await sendMessage('you are subscribed', telegramUser.message.chat.id);
                        const rows = await getLatestVacancies({chat_id: telegramUser.message.chat.id})
                        await postVacancyTg(rows, String(telegramUser.message.chat.id))
                    }
                    if (telegramUser.message?.text == '/stop') {
                        await deleteUser(String(telegramUser.message.chat.id))
                        await sendMessage('you are unsubscribed', telegramUser.message.chat.id);

                    }
                } catch (error) {
                    logger.error(error);
                }
            }
            lastUpdateId = data.result.at(-1)?.update_id ?? lastUpdateId

        } catch (e) {
            logger.error(e);
            await setTimeout(30000);
        }
    }
}

listener().catch((err) => {
    logger.error(err)
    process.exitCode = 1
}).finally(async () => {
    await client.end()
})