
const fs = require('fs');
const path = require('path');
const gamePath = path.join(__dirname, '../data/games.json');

function loadDB() {
    return JSON.parse(fs.readFileSync(gamePath));
}

function saveDB(data) {
    fs.writeFileSync(gamePath, JSON.stringify(data, null, 2));
}

module.exports = async function(ctx) {
    const chatId = ctx.chat.id.toString();
    const userId = ctx.from.id.toString();
    const userName = ctx.from.first_name;
    const wager = parseFloat(ctx.message.text.split(" ")[1]);

    if (!wager || wager <= 0) {
        return ctx.reply("❌ Please use /flip [amount]");
    }

    const games = loadDB();

    if (games[chatId]) {
        return ctx.reply("⚠️ A game is already in progress in this chat.");
    }

    games[chatId] = {
        type: "coinflip",
        chatId,
        player1: userId,
        player1Name: userName,
        wager,
        status: "waiting_for_p1_choice"
    };

    saveDB(games);

    return ctx.reply(`${userName}, choose Heads or Tails:`, {
        reply_markup: {
            inline_keyboard: [[
                { text: "🪙 Heads", callback_data: `p1coin_heads_${chatId}` },
                { text: "🪙 Tails", callback_data: `p1coin_tails_${chatId}` }
            ]]
        }
    });
};
