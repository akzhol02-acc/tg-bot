require("dotenv").config();
const TelegramBot = require("node-telegram-bot-api");
const { Pool } = require("pg");
const cron = require("node-cron");

const TG_TOKEN = "8427622065:AAHCEo8aI424Wtozt4fZ3OKANiwxdEl0yiM";
// const DATABASE_URL = process.env.DATABASE_URL;
const get = 0;
DATABASE_URL = process.env.DATABASE_URL_LOCAL;
const ADMIN_ID = 1140495322;

const {
  commands,
  firstMessage,
  phoneInformation,
  about,
  messages,
  reviews,
} = require("./text.js");

const bot = new TelegramBot(TG_TOKEN, { polling: true });

const pool = new Pool({
  connectionString: DATABASE_URL,
  ssl: { rejectUnauthorized: false },
});

bot.onText(/\/start/, (msg) => {
  const chatId = msg.chat.id;
  bot.sendMessage(
    chatId,
    "Здравствуйте! Поделитесь номером телефона снизу, чтобы зарегистрироваться.",
    {
      reply_markup: {
        keyboard: [[{ text: "Поделиться номером", request_contact: true }]],
        one_time_keyboard: true,
        resize_keyboard: true,
      },
    },
  );
});

// bot.on("contact", async (msg) => {
//   const { chat, contact } = msg;
//   try {
//     await pool.query(
//       "INSERT INTO user_list(chatid, firstname, phone, day) VALUES($1, $2, $3, 1) ON CONFLICT(chatid) DO NOTHING",
//       [chat.id, contact.first_name, contact.phone_number],
//     );
//     bot.sendMessage(
//       chat.id,
//       ` Здравствуйте! ${contact.first_name}. \n\n ${firstMessage}`,
//       { parse_mode: "Markdown" },
//       {
//         reply_markup: { remove_keyboard: true },
//       },
//     );
//     bot.sendMessage(
//       chat.id,
//       "Клиентоориентированность ❤️\nКлиенты — в центре всего, что мы делаем! Мы внимательно изучаем их потребности и предлагаем лучшие решения, чтобы каждый шаг был полон заботы и поддержки.                                       ",
//       {
//         reply_markup: {
//           inline_keyboard: [
//             [
//               {
//                 text: "📲 Получить консультацию",
//                 url: "https://wa.me/77064295050",
//               },
//             ],
//             [
//               {
//                 text: "📊 Рассчитать ипотеку",
//                 url: "https://wa.me/77064295050",
//               },
//             ],
//           ],
//         },
//       },
//     );
//   } catch (err) {
//     console.error("Ошибка при сохранении контакта:", err);
//     bot.sendMessage(chat.id, "Ошибка регистрации, попробуйте позже.");
//   }
// });

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function sendDailyMessages() {
  try {
    const res = await pool.query("SELECT * FROM user_list ORDER BY chatid ASC");

    for (let i = 0; i < res.rows.length; i++) {
      const user = res.rows[i];
      const msg = messages[user.day];

      if (msg) {
        try {
          await bot.sendMessage(user.chatid, msg);
          console.log(`✅ Отправлено: chatid=${user.chatid}, день=${user.day}`);

          await pool.query(
            "UPDATE user_list SET day = day + 1 WHERE chatid = $1",
            [user.chatid],
          );
        } catch (err) {
          console.error(
            `❌ Ошибка отправки chatid=${user.chatid}:`,
            err.message,
          );
        }
      }

      await delay(50);
    }
  } catch (err) {
    console.error("Ошибка при рассылке:", err);
  }
}

cron.schedule(
  "0 10 * * *",
  () => {
    console.log("🚀 Запуск рассылки (10:00 по Астане)");
    sendDailyMessages();
  },
  { timezone: "Asia/Almaty" },
);

async function sendOneTimeMessage(text) {
  try {
    const res = await pool.query("SELECT chatid FROM user_list");

    for (const user of res.rows) {
      try {
        await bot.sendMessage(user.chatid, text);
        await new Promise((resolve) => setTimeout(resolve, 40));
      } catch (err) {
        console.error(
          "Ошибка отправки пользователю:",
          user.chatid,
          err.message,
        );
      }
    }

    console.log("✅ Одноразовая рассылка завершена");
  } catch (err) {
    console.error("Ошибка выборки пользователей:", err);
  }
}

bot.onText(/^\/broadcast (.+)/, async (msg, match) => {
  if (msg.chat.id !== Number(ADMIN_ID)) return;

  const text = match[1];
  await sendOneTimeMessage(text);
  console.log("broadcast sent");
  bot.sendMessage(ADMIN_ID, "✅ Сообщение отправлено всем пользователям");
});
bot.onText(/^\/help$/i, (msg) => bot.sendMessage(msg.chat.id, commands));
bot.onText(/^\/phone$/i, (msg) =>
  bot.sendMessage(msg.chat.id, phoneInformation, {
    reply_markup: {
      inline_keyboard: [
        [
          {
            text: "📲 WhatsApp",
            url: "https://wa.me/77064295050",
          },
        ],
        [
          {
            text: "📞 Instagram",
            url: "https://www.instagram.com/center_ipoteki_astana/",
          },
        ],
      ],
    },
  }),
);
bot.onText(/^\/about$/i, (msg) => {
  const chatId = msg.chat.id;
  bot.sendMessage(chatId, about, { parse_mode: "Markdown" });
});
bot.onText(/^\/reviews$/i, (msg) =>
  bot.sendMessage(
    msg.chat.id,
    reviews[Math.round(Math.random() * reviews.length)],
  ),
);

bot.onText(/^\/testsend$/i, async (msg) => {
  const chatId = msg.chat.id;
  bot.sendMessage(chatId, "🚀 Запускаю тестовую рассылку...");
  await sendDailyMessages();
  bot.sendMessage(chatId, "✅ Тестовая рассылка завершена.");
});
