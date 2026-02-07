
require('dotenv').config();
const { Telegraf } = require('telegraf');
const fs = require('fs');
const path = require('path');

const startCommand = require('./commands/start');
const rpsCommand = require('./commands/rps');
const shootCommand = require('./commands/shoot');
const statsCommand = require('./commands/stats');
const endgameCommand = require('./commands/endgame');
const leaderboardCommand = require('./commands/leaderboard');
const flipCommand = require('./commands/flip');
const wheelCommand = require('./commands/wheel');

const gamePath = path.join(__dirname, 'data/games.json');
const dbPath = path.join(__dirname, 'data/db.json');

const bot = new Telegraf(process.env.TELEGRAM_BOT_TOKEN);

bot.start((ctx) => startCommand(ctx));
bot.command('rps', (ctx) => rpsCommand(ctx));
bot.command('shoot', (ctx) => shootCommand(ctx));
bot.command('stats', (ctx) => statsCommand(ctx));
bot.command('endgame', (ctx) => endgameCommand(ctx));
bot.command('leaderboard', (ctx) => leaderboardCommand(ctx));
bot.command('flip', (ctx) => flipCommand(ctx));
bot.command('wheel', (ctx) => wheelCommand(ctx));

bot.command('spin', async (ctx) => {
  const solana = require('./services/solana');
  const chatId = ctx.chat.id.toString();
  const userId = ctx.from.id.toString();

  const games = JSON.parse(fs.readFileSync(gamePath));
  const db = JSON.parse(fs.readFileSync(dbPath));

  const game = games[chatId];
  if (!game || game.type !== 'wheel') {
    return ctx.reply("❌ No active wheel game.");
  }

  if (game.creator !== userId) {
    return ctx.reply("⚠️ Only the game creator can spin the wheel.");
  }

  if (game.players.length < 2) {
    return ctx.reply("⚠️ Need at least 2 players to spin the wheel.");
  }

  await ctx.reply("🎡 The wheel is spinning...");

  setTimeout(async () => {
    const winner = game.players[Math.floor(Math.random() * game.players.length)];
    const pot = (game.wager * game.players.length).toFixed(3);

    if (db[winner.id]?.pubKey) {
      await solana.payWinner(db[winner.id].pubKey, parseFloat(pot));
    }

    db[winner.id] = {
      wins: (db[winner.id]?.wins || 0) + 1,
      losses: db[winner.id]?.losses || 0,
      currentStreak: (db[winner.id]?.currentStreak || 0) + 1,
      maxStreak: Math.max((db[winner.id]?.maxStreak || 0), (db[winner.id]?.currentStreak || 0) + 1),
      sol: (db[winner.id]?.sol || 0) + parseFloat(pot),
      chatId,
      firstName: winner.name
    };

    games[chatId] = null;
    fs.writeFileSync(gamePath, JSON.stringify(games, null, 2));
    fs.writeFileSync(dbPath, JSON.stringify(db, null, 2));

    await ctx.telegram.sendMessage(chatId,
      `🏆 The winner is <b>${winner.name}</b>! He wins <b>${pot} SOL</b>!`,
      { parse_mode: "HTML" }
    );
  }, 5000);
});

bot.on('callback_query', async (ctx) => {
  const data = ctx.callbackQuery.data;
  const userId = ctx.from.id.toString();
  const userName = ctx.from.first_name;
  const chatId = ctx.chat.id.toString();
  const db = JSON.parse(fs.readFileSync(dbPath));
  const games = JSON.parse(fs.readFileSync(gamePath));

  if (data.startsWith('p1choice_')) {
    const [, choice, chatId] = data.split('_');
    const game = games[chatId];
    if (!game || game.player1 !== userId) return ctx.answerCbQuery("Invalid move.");
    game.choice1 = choice;
    game.status = 'waiting_choice2';
    game.player1Name = ctx.from.first_name;
    fs.writeFileSync(gamePath, JSON.stringify(games, null, 2));
    await ctx.deleteMessage();
    await ctx.telegram.sendMessage(chatId, `${ctx.from.first_name} has challenged the chat to a game of Rock Paper Scissors for ${game.wager} SOL!`, {
      reply_markup: {
        inline_keyboard: [[
          { text: "🪨 Rock", callback_data: `p2choice_rock_${chatId}` },
          { text: "📄 Paper", callback_data: `p2choice_paper_${chatId}` },
          { text: "✂️ Scissors", callback_data: `p2choice_scissors_${chatId}` }
        ]]
      }
    });
    return ctx.answerCbQuery("Your move has been locked in.");
  }

  if (data.startsWith('p2choice_')) {
    const [, choice, chatId] = data.split('_');
    const game = games[chatId];

    if (!game || game.status !== 'waiting_choice2') {
      return ctx.answerCbQuery("⚠️ No active game waiting for Player 2.");
    }

    if (userId === game.player1) {
      return ctx.answerCbQuery("❌ You can't play against yourself.");
    }

    game.player2 = userId;
    game.choice2 = choice;
    game.player2Name = ctx.from.first_name;
    game.status = 'complete';

    const resultMatrix = {
      rock: { rock: 'draw', paper: 'player2', scissors: 'player1' },
      paper: { rock: 'player1', paper: 'draw', scissors: 'player2' },
      scissors: { rock: 'player2', paper: 'player1', scissors: 'draw' }
    };

    const winnerKey = resultMatrix[game.choice1][game.choice2];
    let resultMessage = '';

    if (winnerKey === 'draw') {
      resultMessage = `🤝 It's a draw! Both players chose ${game.choice1}.`;
    } else {
      const loserKey = winnerKey === 'player1' ? 'player2' : 'player1';
      const winnerId = game[winnerKey];
      const loserId = game[loserKey];

      db[winnerId] = {
        wins: (db[winnerId]?.wins || 0) + 1,
        losses: db[winnerId]?.losses || 0,
        currentStreak: (db[winnerId]?.currentStreak || 0) + 1,
        maxStreak: Math.max((db[winnerId]?.maxStreak || 0), (db[winnerId]?.currentStreak || 0) + 1),
        sol: (db[winnerId]?.sol || 0) + game.wager,
        chatId,
        firstName: game[winnerKey + 'Name']
      };

      db[loserId] = {
        wins: db[loserId]?.wins || 0,
        losses: (db[loserId]?.losses || 0) + 1,
        currentStreak: 0,
        maxStreak: db[loserId]?.maxStreak || 0,
        sol: (db[loserId]?.sol || 0) - game.wager,
        chatId,
        firstName: game[loserKey + 'Name']
      };

      resultMessage = `RPS Result:

<b>${game.player1Name}</b> chose ${game.choice1}.
<b>${game.player2Name}</b> chose ${game.choice2}.

The winner is <b>${game[winnerKey + 'Name']}</b>!`;
    }

    delete games[chatId];
    fs.writeFileSync(gamePath, JSON.stringify(games, null, 2));
    fs.writeFileSync(dbPath, JSON.stringify(db, null, 2));

    await ctx.deleteMessage();
    await ctx.telegram.sendMessage(chatId, resultMessage, { parse_mode: "HTML" });
    return ctx.answerCbQuery("✅ RPS complete!");
  }

  if (data.startsWith('p1coin_')) {
    const [, choice, chatId] = data.split('_');
    const game = games[chatId];
    if (!game || game.status !== 'waiting_for_p1_choice') {
      return ctx.answerCbQuery("⚠️ No game available for selection.");
    }
    if (game.player1 !== userId) {
      return ctx.answerCbQuery("❌ Only the game creator can pick first.");
    }

    game.player1Choice = choice;
    game.status = 'waiting_for_opponent';

    fs.writeFileSync(gamePath, JSON.stringify(games, null, 2));
    await ctx.deleteMessage();
    return ctx.telegram.sendMessage(chatId,
      `${game.player1Name} has chosen a side.
Click below to join and play the opposite side.`,
      {
        reply_markup: {
          inline_keyboard: [[
            { text: "🎲 Join Flip", callback_data: `joinflip_${chatId}` }
          ]]
        }
      }
    );
  }

  if (data.startsWith('joinflip_')) {
    const [, chatId] = data.split('_');
    const game = games[chatId];
    if (!game || game.status !== 'waiting_for_opponent' || game.type !== 'coinflip') {
      return ctx.answerCbQuery("⚠️ No valid Coin Flip game found.");
    }
    if (userId === game.player1) return ctx.answerCbQuery("❌ You can't join your own flip.");

    game.player2 = userId;
    game.player2Name = ctx.from.first_name;
    game.player2Choice = game.player1Choice === 'heads' ? 'tails' : 'heads';
    game.status = 'complete';

    const coinResult = Math.random() < 0.5 ? 'heads' : 'tails';
    const winnerKey = coinResult === game.player1Choice ? 'player1' : 'player2';
    const loserKey = winnerKey === 'player1' ? 'player2' : 'player1';
    const winnerId = game[winnerKey];
    const loserId = game[loserKey];

    db[winnerId] = {
      wins: (db[winnerId]?.wins || 0) + 1,
      losses: db[winnerId]?.losses || 0,
      currentStreak: (db[winnerId]?.currentStreak || 0) + 1,
      maxStreak: Math.max((db[winnerId]?.maxStreak || 0), (db[winnerId]?.currentStreak || 0) + 1),
      sol: (db[winnerId]?.sol || 0) + game.wager,
      chatId,
      firstName: game[winnerKey + 'Name']
    };
    db[loserId] = {
      wins: db[loserId]?.wins || 0,
      losses: (db[loserId]?.losses || 0) + 1,
      currentStreak: 0,
      maxStreak: db[loserId]?.maxStreak || 0,
      sol: (db[loserId]?.sol || 0) - game.wager,
      chatId,
      firstName: game[loserKey + 'Name']
    };

    const winRate = (p) => {
      const total = p.wins + p.losses;
      return total > 0 ? ((p.wins / total) * 100).toFixed(1) : "0.0";
    };

    const winnerName = `${game[winnerKey + 'Name']}`;
    const loserName = `${game[loserKey + 'Name']}`;
    const winnerStats = db[winnerId];
    const loserStats = db[loserId];

    const resultMsg = `
<b>Coin Flip Result</b>: ${coinResult.toUpperCase()}!

The winner is ${winnerName}‎! He won <b>${game.wager} SOL</b>!

${winnerName}'s win rate — <b>${winRate(winnerStats)}%</b>, current streak — <b>${winnerStats.currentStreak}</b>, max streak — <b>${winnerStats.maxStreak}</b>.
${loserName}'s win rate — <b>${winRate(loserStats)}%</b>.
`;

    await ctx.deleteMessage();
    await ctx.telegram.sendMessage(chatId, resultMsg, { parse_mode: "HTML" });

    delete games[chatId];
    fs.writeFileSync(gamePath, JSON.stringify(games, null, 2));
    fs.writeFileSync(dbPath, JSON.stringify(db, null, 2));
    return ctx.answerCbQuery("✅ Coin Flip complete!");
  }

  // Join wheel logic
  if (data.startsWith('join_wheel_')) {
    const games = JSON.parse(fs.readFileSync(gamePath));
    const game = games[chatId];

    if (!game || game.type !== 'wheel') {
      return ctx.answerCbQuery("⚠️ No active wheel game.");
    }

    if (game.players.some(p => p.id === userId)) {
      return ctx.answerCbQuery("❌ You're already in the game.");
    }

    game.players.push({ id: userId, name: userName });
    fs.writeFileSync(gamePath, JSON.stringify(games, null, 2));

    await ctx.answerCbQuery("✅ Joined the wheel!");
    return ctx.reply(userName + " joined the wheel! (" + game.players.length + " players in)");
  }
});

bot.launch();
console.log("Paperhands bot is running...");
