const fs = require('fs');
const path = require('path');
const solana = require('../services/solana');

const gamePath = path.join(__dirname, '../data/games.json');
const dbPath = path.join(__dirname, '../data/db.json');

function loadDB(file) {
    return JSON.parse(fs.readFileSync(file));
}

function saveDB(file, data) {
    fs.writeFileSync(file, JSON.stringify(data, null, 2));
}

module.exports = async function(ctx) {
    const games = loadDB(gamePath);
    const db = loadDB(dbPath);
    const refunds = [];

    for (const chatId in games) {
        const game = games[chatId];

        if (game?.player1?.id && db[game.player1.id]?.pubKey) {
            await solana.refundPlayer(db[game.player1.id].pubKey, game.wager || 0);
            refunds.push(`Refunded Player 1: <a href="tg://user?id=${game.player1.id}">${game.player1Name || 'Player 1'}</a>`);
        }

        if (game?.player2?.id && db[game.player2.id]?.pubKey) {
            await solana.refundPlayer(db[game.player2.id].pubKey, game.wager || 0);
            refunds.push(`Refunded Player 2: <a href="tg://user?id=${game.player2.id}">${game.player2Name || 'Player 2'}</a>`);
        }
    }

    // Clear all games
    saveDB(gamePath, {});

    await ctx.replyWithHTML(`❌ All games canceled.\n${refunds.join('\n') || 'No refunds were needed.'}`);
};
