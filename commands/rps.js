
const fs = require('fs');
const path = require('path');

const gamePath = path.join(__dirname, '../data/games.json');
const dbPath = path.join(__dirname, '../data/db.json');

if (!fs.existsSync(gamePath)) fs.writeFileSync(gamePath, JSON.stringify({}));

function loadDB(filePath) {
    return JSON.parse(fs.readFileSync(filePath));
}
function saveDB(filePath, data) {
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2));
}

module.exports = async function(ctx) {
    const userId = ctx.from.id.toString();
    const chatId = ctx.chat.id.toString();
    const amount = parseFloat(ctx.message.text.split(" ")[1]);

    if (!amount || amount <= 0) {
        return ctx.reply("❌ Please use: /rps [amount]");
    }

    const db = loadDB(dbPath);
    const games = loadDB(gamePath);

    if (!db[userId]) return ctx.reply("❌ You need to /start first.");

    if (games[chatId]) {
        return ctx.reply("⚠️ A game is already in progress in this chat.");
    }

    games[chatId] = {
        createdAt: Date.now(),
        player1: userId,
        player2: null,
        choice1: null,
        choice2: null,
        wager: amount,
        status: 'waiting_choice1'
    };

    saveDB(gamePath, games);

    await ctx.reply("🧠 Choose your move:", {
        reply_markup: {
            inline_keyboard: [
                [
                    { text: "🪨 Rock", callback_data: `p1choice_rock_${chatId}` },
                    { text: "📄 Paper", callback_data: `p1choice_paper_${chatId}` },
                    { text: "✂️ Scissors", callback_data: `p1choice_scissors_${chatId}` }
                ]
            ]
        }
    });
};
