
const fs = require('fs');
const path = require('path');

const gamePath = path.join(__dirname, '../data/games.json');
const dbPath = path.join(__dirname, '../data/db.json');

function loadDB(filePath) {
    return JSON.parse(fs.readFileSync(filePath));
}
function saveDB(filePath, data) {
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2));
}

const validChoices = ['rock', 'paper', 'scissors'];

function determineWinner(choice1, choice2) {
    if (choice1 === choice2) return 'draw';
    if ((choice1 === 'rock' && choice2 === 'scissors') ||
        (choice1 === 'paper' && choice2 === 'rock') ||
        (choice1 === 'scissors' && choice2 === 'paper')) {
        return 'player1';
    }
    return 'player2';
}

function getLeaderboardPosition(db, userId, chatId) {
    const balances = Object.entries(db)
        .filter(([_, data]) => data.chatId === chatId)
        .map(([uid, data]) => ({ userId: uid, sol: data.sol || 0 }))
        .sort((a, b) => b.sol - a.sol);
    return balances.findIndex(entry => entry.userId === userId) + 1;
}

function formatPercentage(wins, losses) {
    const total = wins + losses;
    return total > 0 ? ((wins / total) * 100).toFixed(1) : "0.0";
}

module.exports = async function(ctx) {
    const userId = ctx.from.id.toString();
    const chatId = ctx.chat.id.toString();
    const choice = ctx.message.text.split(" ")[1];

    if (!validChoices.includes(choice)) {
        return ctx.reply("❌ Invalid choice. Use /shoot rock|paper|scissors");
    }

    const games = loadDB(gamePath);
    const db = loadDB(dbPath);
    const game = games[chatId];

    if (!game || game.status !== 'ready') {
        return ctx.reply("❌ No active RPS game.");
    }

    if (userId !== game.player1 && userId !== game.player2) {
        return ctx.reply("❌ You're not part of this game.");
    }

    try { await ctx.deleteMessage(ctx.message.message_id); } catch (e) {}

    if (userId === game.player1 && !game.choice1) game.choice1 = choice;
    else if (userId === game.player2 && !game.choice2) game.choice2 = choice;
    else return;

    setTimeout(() => {
        ctx.reply("✅ Your move has been locked in.");
    }, 500);

    if (game.choice1 && game.choice2) {
        const winnerKey = determineWinner(game.choice1, game.choice2);
        const loserKey = winnerKey === 'player1' ? 'player2' : 'player1';
        const winnerId = game[winnerKey];
        const loserId = game[loserKey];

        db[winnerId] = db[winnerId] || { wins: 0, losses: 0, currentStreak: 0, maxStreak: 0, sol: 0, chatId };
        db[loserId] = db[loserId] || { wins: 0, losses: 0, currentStreak: 0, maxStreak: 0, sol: 0, chatId };

        db[winnerId].wins++;
        db[winnerId].currentStreak = (db[winnerId].currentStreak || 0) + 1;
        db[winnerId].maxStreak = Math.max(db[winnerId].maxStreak, db[winnerId].currentStreak);
        db[winnerId].sol += game.wager;

        db[loserId].losses++;
        db[loserId].currentStreak = 0;
        db[loserId].sol -= game.wager;

        const winnerStats = db[winnerId];
        const loserStats = db[loserId];

        const winnerPosition = getLeaderboardPosition(db, winnerId, chatId);
        const loserPosition = getLeaderboardPosition(db, loserId, chatId);

        const winRateWinner = formatPercentage(winnerStats.wins, winnerStats.losses);
        const winRateLoser = formatPercentage(loserStats.wins, loserStats.losses);

        const resultMsg = 
`The winner is <b>${ctx.from.first_name}</b>‎! He won <b>${game.wager}</b> SOL!

<b>${ctx.from.first_name}</b> position in the leaderboard is <b>${winnerPosition}</b>.
<b>${loserId}</b> position in the leaderboard is <b>${loserPosition}</b>.

Win rate of the winner — <b>${winRateWinner}%</b>.
His current win streak — <b>${winnerStats.currentStreak}</b>, max win streak — <b>${winnerStats.maxStreak}</b>.
Win rate of the loser — <b>${winRateLoser}%</b>.`;

        delete games[chatId];
        saveDB(gamePath, games);
        saveDB(dbPath, db);

        return ctx.replyWithHTML(resultMsg);
    }

    saveDB(gamePath, games);
};
