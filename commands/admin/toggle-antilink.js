const { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder } = require('discord.js');
const GuildSettings = require('../../models/GuildSettings');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('antilink')
    .setDescription('Toggle anti-link protection (deletes messages containing URLs)')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

  async execute(interaction) {
    await interaction.deferReply({ ephemeral: true });

    const guildId = interaction.guild.id;
    let settings = await GuildSettings.findOneAndUpdate(
      { guildId },
      { $setOnInsert: { guildId } },
      { upsert: true, new: true }
    );

    settings.antiLink = !settings.antiLink;
    await settings.save();

    const enabled = settings.antiLink;
    const embed = new EmbedBuilder()
      .setColor(enabled ? 'Green' : 'Red')
      .setTitle('🛡️ Anti-Link Protection')
      .setDescription(`Anti-Link is now **${enabled ? 'ENABLED' : 'DISABLED'}**.`)
      .setTimestamp();

    await interaction.editReply({ embeds: [embed] });
  },
};

