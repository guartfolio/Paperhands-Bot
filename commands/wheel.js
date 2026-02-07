const fs = require('fs');
const path = require('path');

const gamePath = path.join(__dirname, '../data/games.json');
if (!fs.existsSync(gamePath)) fs.writeFileSync(gamePath, JSON.stringify({}));

function loadGames() {
  return JSON.parse(fs.readFileSync(gamePath));
}

function saveGames(data) {
  fs.writeFileSync(gamePath, JSON.stringify(data, null, 2));
}

module.exports = async function(ctx) {
  const userId = ctx.from.id.toString();
  const chatId = ctx.chat.id.toString();
  const amount = parseFloat(ctx.message.text.split(" ")[1]);

  if (!amount || amount <= 0) {
    return ctx.reply("❌ Please use: /wheel [amount]");
  }

  const games = loadGames();

  if (games[chatId]) {
    return ctx.reply("⚠️ A game is already in progress in this chat.");
  }

  games[chatId] = {
    type: "wheel",
    creator: userId,
    wager: amount,
    players: [{ id: userId, name: ctx.from.first_name }],
    status: "waiting"
  };

  saveGames(games);

  await ctx.replyWithHTML(
    `🎡 A Wheel Game has begun for ${amount} SOL! 🎡

Click below to join`,
    {
      reply_markup: {
        inline_keyboard: [[
          { text: "Join the Wheel", callback_data: `join_wheel_${chatId}` }
        ]]
      }
    }
  );
};
