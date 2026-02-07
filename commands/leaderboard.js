
const fs = require('fs');
const path = require('path');

const dbPath = path.join(__dirname, '../data/db.json');

function loadDB() {
    return JSON.parse(fs.readFileSync(dbPath));
}

function calculateWinRate(wins, losses) {
    const total = wins + losses;
    return total > 0 ? ((wins / total) * 100).toFixed(1) : "0.0";
}

module.exports = async function(ctx) {
    const db = loadDB();

    const users = Object.entries(db)
        .filter(([_, data]) => typeof data.wins === 'number' && typeof data.losses === 'number')
        .map(([userId, data]) => {
            const winRate = calculateWinRate(data.wins, data.losses);
            return {
                userId,
                firstName: data.firstName || "Unknown",
                winRate: parseFloat(winRate),
                wins: data.wins,
                losses: data.losses,
            };
        })
        .sort((a, b) => b.winRate - a.winRate)
        .slice(0, 10); // top 10

    if (users.length === 0) {
        return ctx.reply("📉 No users with recorded stats yet.");
    }

    let message = "📊 <b>Top Players by Win Rate</b> 📊\n\n";
    users.forEach((user, index) => {
        message += `${index + 1}. <a href="tg://user?id=${user.userId}">${user.firstName}</a> — <b>${user.winRate}%</b> (${user.wins}W/${user.losses}L)\n`;
    });

    ctx.replyWithHTML(message);
};
