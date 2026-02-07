const fs = require('fs');
const path = require('path');

const dbPath = path.join(__dirname, '../data/db.json');

module.exports = async (ctx) => {
  const userId = ctx.from.id.toString();
  const db = JSON.parse(fs.readFileSync(dbPath));

  const userStats = db[userId];

  if (!userStats) {
    return ctx.reply("❌ No stats found. Play some games first!");
  }

  const totalGames = (userStats.wins || 0) + (userStats.losses || 0);
  const winRate = totalGames > 0
    ? ((userStats.wins / totalGames) * 100).toFixed(1)
    : "0.0";

  return ctx.replyWithHTML(`
<b>📊 Stats for ${userStats.firstName}</b>

🏆 Wins: <b>${userStats.wins || 0}</b>
💀 Losses: <b>${userStats.losses || 0}</b>
🔥 Current Streak: <b>${userStats.currentStreak || 0}</b>
🏅 Max Streak: <b>${userStats.maxStreak || 0}</b>
💰 Total SOL Won: <b>${(userStats.sol || 0).toFixed(3)} SOL</b>
📈 Win Rate: <b>${winRate}%</b>
  `);
};
