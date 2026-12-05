const { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder } = require('discord.js');
const GuildSettings = require('../../models/GuildSettings');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('antilink')
    .setDescription('Toggle anti-link protection (deletes messages containing URLs)')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

    async execute(interaction) {
    // 1. Turant Discord ko batayein ki bot kaam kar raha hai (3-sec timeout khatam)
    await interaction.deferReply({ ephemeral: true });

    const guildId = interaction.guild.id;

    // 2. Safe Upsert: Agar record nahi hai toh banayega, hai toh fetch karega (No E11000 error)
    let settings = await GuildSettings.findOneAndUpdate(
      { guildId },
      { $setOnInsert: { guildId } },
      { upsert: true, new: true }
    );

    // 3. Toggle update karein
    settings.antiLink = !settings.antiLink;
    await settings.save();

    const enabled = settings.antiLink;
    const embed = new EmbedBuilder()
      .setColor(enabled ? 'Green' : 'Red')
      .setTitle('🛡️ Anti-Link Protection')
      .setDescription(`Anti-Link ab **${enabled ? 'ENABLED (ON)' : 'DISABLED (OFF)'}** ho gaya hai.`)
      .setTimestamp();

    // 4. deferReply() ke baad editReply() use karein
    await interaction.editReply({ embeds: [embed] });
  },
