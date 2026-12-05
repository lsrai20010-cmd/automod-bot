require('dotenv').config();
const { Client, GatewayIntentBits, Collection, Partials, EmbedBuilder } = require('discord.js');
const fs = require('fs');
const mongoose = require('mongoose');
const path = require('path');
const express = require('express');
const deploy = require ('./deploy-commands.js')
const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildModeration,
  ],
  partials: [Partials.Message, Partials.Channel, Partials.GuildMember],
});

client.commands = new Collection();

// Load commands
const commandsPath = path.join(__dirname, 'commands');
fs.readdirSync(commandsPath).forEach(dir => {
  const commandFiles = fs.readdirSync(path.join(commandsPath, dir)).filter(file => file.endsWith('.js'));
  for (const file of commandFiles) {
    const command = require(path.join(commandsPath, dir, file));
    if (command.data && command.execute) {
      client.commands.set(command.data.name, command);
    }
  }
});

// Status event
client.once('clientReady', () => {
  console.log(`✅ Bot ready as ${client.user.tag}`);
  client.user.setPresence({
    activities: [{ name: 'your server 👀', type: 3 }],
    status: 'online'
  });
});

// Clean interaction handler
client.on('interactionCreate', async interaction => {
  if (interaction.isChatInputCommand()) {
    const command = client.commands.get(interaction.commandName);
    if (!command) return;

    try {
      await command.execute(interaction, client);
    } catch (error) {
      console.error(`Error executing command ${interaction.commandName}:`, error);
      const errorEmbed = new EmbedBuilder()
        .setTitle('❌ Command Error')
        .setDescription('There was an error executing this command.')
        .setColor('Red');

      if (interaction.replied || interaction.deferred) {
        await interaction.followUp({ embeds: [errorEmbed], ephemeral: true });
      } else {
        await interaction.reply({ embeds: [errorEmbed], ephemeral: true });
      }
    }
  }

  // Handle other types of interactions here if needed
  // Example: button/menu interactions can go here
});

// MongoDB connection
mongoose.connect(process.env.MONGO_URI, {
  useNewUrlParser: true,
  useUnifiedTopology: true,
}).then(() => {
  console.log('✅ Connected to MongoDB');
  client.login(process.env.DISCORD_TOKEN);
}).catch(err => {
  console.error('❌ MongoDB connection error:', err);
});

// Event loader
const eventsPath = path.join(__dirname, 'events');
if (fs.existsSync(eventsPath)) {
  const eventFiles = fs.readdirSync(eventsPath).filter(file => file.endsWith('.js'));

  for (const file of eventFiles) {
    const event = require(path.join(eventsPath, file));
    if (event.once) {
      client.once(event.name, (...args) => event.execute(...args, client));
    } else {
      client.on(event.name, (...args) => event.execute(...args, client));
    }
  }
}

// KeepAlive & Dashboard Server
const GuildSettings = require('./models/GuildSettings');
const modCaseSchema = new mongoose.Schema({
  guildId: { type: String, required: true },
  caseId: { type: Number, required: true },
  userId: { type: String, required: true },
  userTag: { type: String, required: true },
  moderatorTag: { type: String, required: true },
  action: { type: String, required: true },
  reason: { type: String, default: 'No reason provided' },
  createdAt: { type: Date, default: Date.now }
});
const ModCase = mongoose.models.ModCase || mongoose.model('ModCase', modCaseSchema);

const app = express();

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

app.get('/', (req, res) => {
  res.send('Bot is alive!');
});

app.get('/dashboard', (req, res) => {
  res.send(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>AUTOMOD Pro Dashboard</title>
  <script src="https://tailwindcss.com"></script>
</head>
<body class="bg-[#1e1f22] text-white min-h-screen p-6">
  <div class="max-w-4xl mx-auto">
    <h1 class="text-3xl font-bold mb-6">🛡️ AUTOMOD Pro Control Panel</h1>
    <div class="bg-[#2b2d31] p-4 rounded-xl mb-6 flex flex-wrap gap-3">
      <input id="guildId" type="text" placeholder="Enter Discord Server ID" class="bg-[#1e1f22] px-4 py-2 rounded-lg flex-1 border border-gray-700" />
      <input id="password" type="password" placeholder="Dashboard Password" class="bg-[#1e1f22] px-4 py-2 rounded-lg border border-gray-700" />
      <button onclick="loadData()" class="bg-indigo-600 hover:bg-indigo-700 px-5 py-2 rounded-lg font-semibold">Load Server</button>
    </div>
    <div class="bg-[#2b2d31] p-6 rounded-xl mb-6">
      <h2 class="text-xl font-bold mb-4">⚡ Auto-Moderation Toggles</h2>
      <div class="flex justify-between items-center py-3 border-b border-gray-700">
        <span>Anti-Link Protection</span>
        <input id="antiLink" type="checkbox" class="w-6 h-6 accent-indigo-500" />
      </div>
      <div class="flex justify-between items-center py-3">
        <span>Anti-Spam Protection</span>
        <input id="antiSpam" type="checkbox" class="w-6 h-6 accent-indigo-500" />
      </div>
      <button onclick="saveData()" class="mt-4 w-full bg-emerald-600 hover:bg-emerald-700 py-2.5 rounded-lg font-bold">Save Changes</button>
    </div>
    <div class="bg-[#2b2d31] p-6 rounded-xl">
      <h2 class="text-xl font-bold mb-4">📋 Recent Moderation Cases</h2>
      <div id="casesList" class="space-y-2 text-sm text-gray-300">Server ID daal kar Load par click karein...</div>
    </div>
  </div>
  <script>
    async function loadData() {
      const guildId = document.getElementById('guildId').value.trim();
      if (!guildId) return alert('Server ID daalein!');
      const res = await fetch('/api/guild/' + guildId);
      const data = await res.json();
      document.getElementById('antiLink').checked = !!data.settings.antiLink;
      document.getElementById('antiSpam').checked = !!data.settings.antiSpam;
      const list = document.getElementById('casesList');
      list.innerHTML = data.cases.length
        ? data.cases.map(c => '<div class="bg-[#1e1f22] p-3 rounded-lg flex justify-between"><span><b>#' + c.caseId + ' [' + c.action + ']</b> ' + c.userTag + ' — ' + c.reason + '</span><span class="text-gray-400">by ' + c.moderatorTag + '</span></div>').join('')
        : 'Koi moderation case nahi mila.';
    }
    async function saveData() {
      const guildId = document.getElementById('guildId').value.trim();
      const password = document.getElementById('password').value;
      const antiLink = document.getElementById('antiLink').checked;
      const antiSpam = document.getElementById('antiSpam').checked;
      const res = await fetch('/api/guild/' + guildId, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ antiLink, antiSpam, password })
      });
      const data = await res.json();
      if (data.error) return alert(data.error);
      alert('✅ Settings Saved & Synced with Bot!');
    }
  </script>
</body>
</html>`);
});


app.get('/api/guild/:guildId', async (req, res) => {
  const { guildId } = req.params;
  const settings = await GuildSettings.findOneAndUpdate(
    { guildId },
    { $setOnInsert: { guildId } },
    { upsert: true, new: true }
  );
  const cases = await ModCase.find({ guildId }).sort({ createdAt: -1 }).limit(20);
  res.json({ settings, cases });
});

app.post('/api/guild/:guildId', async (req, res) => {
  const { guildId } = req.params;
  const { antiLink, antiSpam, password } = req.body;

  if (password !== process.env.DASHBOARD_PASS) {
    return res.status(401).json({ error: 'Wrong Dashboard Password!' });
  }

  const updated = await GuildSettings.findOneAndUpdate(
    { guildId },
    { $set: { antiLink, antiSpam } },
    { upsert: true, new: true }
  );
  res.json({ success: true, settings: updated });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`[+] KeepAlive & Dashboard server running on port ${PORT}`);
});

// Error catcher
process.on('unhandledRejection', error => {
  console.error('Unhandled promise rejection:', error);
});
