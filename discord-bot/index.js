import 'dotenv/config';
import {
  ChannelType,
  Client,
  EmbedBuilder,
  Events,
  GatewayIntentBits,
  InteractionContextType,
  MessageFlags,
  PermissionFlagsBits,
  REST,
  Routes,
  SlashCommandBuilder,
} from 'discord.js';

const { DISCORD_TOKEN, GUILD_ID, SETUP_USER_IDS = '' } = process.env;

const ALLOWED_SETUP_USERS = new Set(
  SETUP_USER_IDS.split(',')
    .map((id) => id.trim())
    .filter(Boolean)
);

if (!DISCORD_TOKEN || !GUILD_ID) {
  console.error('Missing required environment variables: DISCORD_TOKEN and GUILD_ID must be set in .env');
  process.exit(1);
}

const COLORS = {
  EMERALD: 0x16a34a,
  GOLD: 0xd4af37,
};

// Top-to-bottom hierarchy (index 0 = highest)
const ROLE_DEFINITIONS = [
  {
    key: 'creator',
    name: 'Eucord Creator',
    color: '#D4AF37',
    hoist: true,
    permissions: [PermissionFlagsBits.Administrator],
  },
  {
    key: 'staff',
    name: 'Staff',
    color: '#16A34A',
    hoist: true,
    permissions: [
      PermissionFlagsBits.ManageMessages,
      PermissionFlagsBits.KickMembers,
      PermissionFlagsBits.BanMembers,
      PermissionFlagsBits.ModerateMembers,
      PermissionFlagsBits.ManageThreads,
    ],
  },
  {
    key: 'contributor',
    name: 'Contributor',
    color: '#52C987',
    hoist: true,
    permissions: [],
  },
  {
    key: 'verified',
    name: 'Eucord Verified',
    color: '#E4C26B',
    hoist: true,
    permissions: [],
  },
  {
    key: 'member',
    name: 'Member',
    color: '#99AAB5',
    hoist: false,
    permissions: [],
  },
];

function buildCategoryDefinitions(guild, rolesByKey) {
  const everyoneId = guild.roles.everyone.id;
  const staffId = rolesByKey.staff.id;
  const creatorId = rolesByKey.creator.id;

  return [
    {
      name: '📌 INFORMATION',
      permissionOverwrites: [
        {
          id: everyoneId,
          allow: [
            PermissionFlagsBits.ViewChannel,
            PermissionFlagsBits.ReadMessageHistory,
            PermissionFlagsBits.AddReactions,
          ],
          deny: [
            PermissionFlagsBits.SendMessages,
            PermissionFlagsBits.CreatePublicThreads,
            PermissionFlagsBits.CreatePrivateThreads,
            PermissionFlagsBits.SendMessagesInThreads,
          ],
        },
        {
          id: staffId,
          allow: [
            PermissionFlagsBits.ViewChannel,
            PermissionFlagsBits.SendMessages,
            PermissionFlagsBits.CreatePublicThreads,
            PermissionFlagsBits.SendMessagesInThreads,
            PermissionFlagsBits.ReadMessageHistory,
          ],
        },
        {
          id: creatorId,
          allow: [
            PermissionFlagsBits.ViewChannel,
            PermissionFlagsBits.SendMessages,
            PermissionFlagsBits.CreatePublicThreads,
            PermissionFlagsBits.SendMessagesInThreads,
            PermissionFlagsBits.ReadMessageHistory,
          ],
        },
      ],
      channels: [
        { name: '📢・announcements', type: ChannelType.GuildText },
        { name: '🚀・releases', type: ChannelType.GuildText },
        { name: '📜・rules', type: ChannelType.GuildText, embedKey: 'rules' },
        { name: '❓・faq', type: ChannelType.GuildText, embedKey: 'faq' },
        { name: '🏅・badges', type: ChannelType.GuildText, embedKey: 'badges' },
      ],
    },
    {
      name: '💬 COMMUNITY',
      permissionOverwrites: [
        {
          id: everyoneId,
          allow: [
            PermissionFlagsBits.ViewChannel,
            PermissionFlagsBits.SendMessages,
            PermissionFlagsBits.ReadMessageHistory,
          ],
        },
      ],
      channels: [
        { name: '💬・general', type: ChannelType.GuildText },
        { name: '🇹🇷・turkish', type: ChannelType.GuildText },
        { name: '🖼️・showcase', type: ChannelType.GuildText },
        { name: '🤖・bot-commands', type: ChannelType.GuildText },
      ],
    },
    {
      name: '🛠️ SUPPORT & FEEDBACK',
      permissionOverwrites: [
        {
          id: everyoneId,
          allow: [
            PermissionFlagsBits.ViewChannel,
            PermissionFlagsBits.SendMessages,
            PermissionFlagsBits.CreatePublicThreads,
            PermissionFlagsBits.SendMessagesInThreads,
            PermissionFlagsBits.ReadMessageHistory,
          ],
        },
      ],
      channels: [
        {
          name: '🆘・support',
          type: ChannelType.GuildForum,
          tags: ['Installation', 'Plugins', 'Themes', 'Solved'],
        },
        {
          name: '🐛・bug-reports',
          type: ChannelType.GuildForum,
          tags: ['Stable', 'PTB', 'Canary', 'Fixed'],
        },
        {
          name: '💡・suggestions',
          type: ChannelType.GuildForum,
          tags: ['Plugin', 'Theme', 'Core', 'Planned'],
        },
      ],
    },
    {
      name: '🧩 PLUGINS & THEMES',
      permissionOverwrites: [
        {
          id: everyoneId,
          allow: [
            PermissionFlagsBits.ViewChannel,
            PermissionFlagsBits.SendMessages,
            PermissionFlagsBits.ReadMessageHistory,
          ],
        },
      ],
      channels: [
        { name: '🔌・plugins', type: ChannelType.GuildText },
        { name: '🎨・themes', type: ChannelType.GuildText },
        { name: '🧪・development', type: ChannelType.GuildText },
      ],
    },
    {
      name: '🔒 STAFF',
      permissionOverwrites: [
        {
          id: everyoneId,
          deny: [PermissionFlagsBits.ViewChannel],
        },
        {
          id: staffId,
          allow: [
            PermissionFlagsBits.ViewChannel,
            PermissionFlagsBits.SendMessages,
            PermissionFlagsBits.ReadMessageHistory,
          ],
        },
        {
          id: creatorId,
          allow: [
            PermissionFlagsBits.ViewChannel,
            PermissionFlagsBits.SendMessages,
            PermissionFlagsBits.ReadMessageHistory,
          ],
        },
      ],
      channels: [
        { name: '🛡️・mod-chat', type: ChannelType.GuildText },
        { name: '📋・logs', type: ChannelType.GuildText },
        { name: '🐙・github-feed', type: ChannelType.GuildText },
      ],
    },
  ];
}

function getStarterEmbeds(key) {
  if (key === 'rules') {
    const rulesEmbed = new EmbedBuilder()
      .setColor(COLORS.EMERALD)
      .setTitle('📜 Eucord Community Rules')
      .setDescription(
        'Welcome to the official **Eucord** community server for Discord Phoenix (Rust + GPUI). Please follow these rules to keep the community welcoming and helpful:'
      )
      .addFields(
        {
          name: '1. Respect Everyone',
          value:
            'Be respectful and constructive. Harassment, hate speech, personal attacks, or discrimination of any kind will not be tolerated.',
        },
        {
          name: '2. Keep Channels On-Topic',
          value:
            'Use the appropriate channels and forum tags for support, bug reports, plugin/theme discussions, and general chat.',
        },
        {
          name: '3. No Spam, Scams, or Malicious Content',
          value:
            'Do not post spam, phishing links, unsolicited advertisements, NSFW content, pirated software, or untrusted binaries.',
        },
        {
          name: '4. No Bypass or Abuse Requests',
          value:
            'Do not share or request plugins/modifications that bypass Nitro, paywalls, access gates, or abuse Discord APIs.',
        },
        {
          name: '5. Follow Staff Guidance',
          value:
            'Respect decisions made by the **Staff** team and follow Discord Community Guidelines and Terms of Service.',
        }
      )
      .setFooter({ text: 'Eucord Community' });

    const tosEmbed = new EmbedBuilder()
      .setColor(COLORS.GOLD)
      .setTitle('⚠️ Third-Party Client Modification Notice')
      .setDescription(
        'Third-party client modifications may violate **Discord’s Terms of Service**. By installing or using Eucord, you acknowledge that you do so at your own risk and assume full responsibility for your account.'
      );

    return [rulesEmbed, tosEmbed];
  }

  if (key === 'faq') {
    const faqEmbed = new EmbedBuilder()
      .setColor(COLORS.EMERALD)
      .setTitle('❓ Eucord — Frequently Asked Questions')
      .setDescription(
        'Quick answers to the most common questions about installing, using, and troubleshooting **Eucord** on Discord Phoenix.'
      )
      .addFields(
        {
          name: '🚀 How do I install Eucord?',
          value:
            'Download and run **`EucordInstaller.exe`** from the GitHub Releases page, choose your Discord Phoenix build (**Stable**, **PTB**, **Canary**, or standalone), and click **Install** in one click.',
        },
        {
          name: '📁 Where are Eucord files stored?',
          value:
            'All Eucord files are installed to **`%LOCALAPPDATA%\\Eucord`**. Discord’s own application files are never modified.',
        },
        {
          name: '🗑️ How do I uninstall Eucord?',
          value:
            'Open **`EucordInstaller.exe`** and click **Uninstall**, or run **`eucord.exe --uninstall`** from your terminal.',
        },
        {
          name: '🎮 How do I fix corrupted streams on AMD GPUs?',
          value:
            'Open **User Settings → Eucord** inside Discord and enable the **Stream Fix** toggle. This disables H.265/AV1 hardware decoding (falling back to H.264/VP8/VP9) to resolve corrupted streams on older GPUs such as **AMD Polaris**.',
        },
        {
          name: '🐙 Where is the official source code & releases?',
          value: '[github.com/dusgunv/Eucord](https://github.com/dusgunv/Eucord)',
        }
      )
      .setFooter({ text: 'Eucord • Native Rust + GPUI Mod for Discord Phoenix' });

    return [faqEmbed];
  }

  if (key === 'badges') {
    const badgesEmbed = new EmbedBuilder()
      .setColor(COLORS.GOLD)
      .setTitle('🏅 Eucord Profile & Server Badges')
      .setDescription(
        'Eucord features special badges to recognize the creator and trusted members of the community.'
      )
      .addFields(
        {
          name: '👑 Eucord Creator',
          value:
            'Reserved exclusively for the founder and lead developer of Eucord.',
        },
        {
          name: '✨ Eucord Verified',
          value:
            'Awarded to verified community contributors, plugin/theme authors, and trusted members recognized by the team.',
        },
        {
          name: '🔒 How are badges granted?',
          value:
            'All badges are **manually granted exclusively by the Eucord team**. Badges cannot be purchased, requested automatically, or claimed through third-party tools.',
        }
      )
      .setFooter({ text: 'Eucord Team • Manual Verification Only' });

    return [badgesEmbed];
  }

  return null;
}

async function ensureRoles(guild, summary) {
  await guild.roles.fetch();
  const rolesByKey = {};

  for (const def of ROLE_DEFINITIONS) {
    let role = guild.roles.cache.find((r) => r.name === def.name);
    if (role) {
      rolesByKey[def.key] = role;
      summary.rolesExisting.push(def.name);
    } else {
      role = await guild.roles.create({
        name: def.name,
        colors: { primaryColor: def.color },
        hoist: def.hoist,
        permissions: def.permissions,
        reason: 'Eucord automated server setup',
      });
      rolesByKey[def.key] = role;
      summary.rolesCreated.push(def.name);
    }
  }

  // Enforce top-to-bottom hierarchy for roles below the bot's highest role
  try {
    const botMember = await guild.members.fetchMe({ force: true });
    const botHighestPos = botMember.roles.highest.position;
    const orderedRoles = ROLE_DEFINITIONS.map((def) => rolesByKey[def.key]).filter(
      (role) => role && role.position < botHighestPos
    );

    if (orderedRoles.length > 1) {
      const topTargetPos = Math.min(
        botHighestPos - 1,
        Math.max(orderedRoles.length, ...orderedRoles.map((r) => r.position))
      );

      const positionUpdates = orderedRoles.map((role, index) => ({
        role: role.id,
        position: Math.max(1, topTargetPos - index),
      }));

      await guild.roles.setPositions(positionUpdates);
    }
  } catch (err) {
    summary.warnings.push(`Role hierarchy could not be fully reordered: ${err.message}`);
  }

  return rolesByKey;
}

async function ensureForumTags(channel, tagNames) {
  const existingTags = channel.availableTags ?? [];
  const existingNames = new Set(existingTags.map((t) => t.name.toLowerCase()));
  const missingTags = tagNames
    .filter((name) => !existingNames.has(name.toLowerCase()))
    .map((name) => ({ name }));

  if (missingTags.length === 0) {
    return false;
  }

  const combined = [...existingTags, ...missingTags].slice(0, 20);
  await channel.setAvailableTags(combined, 'Eucord automated server setup');
  return true;
}

async function ensureCategoriesAndChannels(guild, rolesByKey, summary) {
  await guild.channels.fetch();
  const categories = buildCategoryDefinitions(guild, rolesByKey);

  for (const catDef of categories) {
    let category = guild.channels.cache.find(
      (ch) => ch.type === ChannelType.GuildCategory && ch.name === catDef.name
    );

    if (category) {
      summary.categoriesExisting.push(catDef.name);
    } else {
      category = await guild.channels.create({
        name: catDef.name,
        type: ChannelType.GuildCategory,
        permissionOverwrites: catDef.permissionOverwrites,
        reason: 'Eucord automated server setup',
      });
      summary.categoriesCreated.push(catDef.name);
    }

    for (const chDef of catDef.channels) {
      let channel = guild.channels.cache.find(
        (ch) =>
          ch.parentId === category.id &&
          ch.name === chDef.name &&
          ch.type === chDef.type
      );

      if (!channel) {
        // Fallback match by name + type anywhere in guild to stay idempotent if moved
        channel = guild.channels.cache.find(
          (ch) => ch.name === chDef.name && ch.type === chDef.type
        );
      }

      if (channel) {
        summary.channelsExisting.push(chDef.name);
        if (chDef.type === ChannelType.GuildForum && chDef.tags?.length) {
          try {
            const updated = await ensureForumTags(channel, chDef.tags);
            if (updated) {
              summary.tagsUpdated.push(chDef.name);
            }
          } catch (err) {
            summary.warnings.push(`Could not update tags for ${chDef.name}: ${err.message}`);
          }
        }
      } else {
        if (
          chDef.type === ChannelType.GuildForum &&
          !guild.features.includes('COMMUNITY')
        ) {
          summary.warnings.push(
            `Skipped forum channel ${chDef.name}: Enable "Community" in Server Settings first, then re-run /setup.`
          );
          continue;
        }

        try {
          const createOptions = {
            name: chDef.name,
            type: chDef.type,
            parent: category.id,
            reason: 'Eucord automated server setup',
          };

          if (chDef.type === ChannelType.GuildForum && chDef.tags?.length) {
            createOptions.availableTags = chDef.tags.map((name) => ({ name }));
          }

          channel = await guild.channels.create(createOptions);
          summary.channelsCreated.push(chDef.name);
        } catch (err) {
          summary.warnings.push(`Failed to create ${chDef.name}: ${err.message}`);
          continue;
        }
      }

      if (chDef.embedKey && channel.isTextBased()) {
        try {
          const recent = await channel.messages.fetch({ limit: 1 });
          if (recent.size === 0) {
            const embeds = getStarterEmbeds(chDef.embedKey);
            if (embeds) {
              await channel.send({ embeds });
              summary.embedsSent.push(chDef.name);
            }
          }
        } catch (err) {
          summary.warnings.push(`Failed to send starter embed in ${chDef.name}: ${err.message}`);
        }
      }
    }
  }
}

const setupCommand = new SlashCommandBuilder()
  .setName('setup')
  .setDescription('Create missing Eucord server roles, categories, channels, and starter embeds.')
  .setContexts(InteractionContextType.Guild);

const client = new Client({
  intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMembers],
});

client.once(Events.ClientReady, async (readyClient) => {
  console.log(`Logged in as ${readyClient.user.tag}`);

  const inviteUrl = `https://discord.com/oauth2/authorize?client_id=${readyClient.user.id}&permissions=8&integration_type=0&scope=bot+applications.commands`;
  const targetGuild = readyClient.guilds.cache.get(GUILD_ID);

  if (!targetGuild) {
    console.warn(`Bot is NOT a member of GUILD_ID=${GUILD_ID}.`);
    console.warn(
      `Current guilds: ${
        readyClient.guilds.cache.map((g) => `${g.name} (${g.id})`).join(', ') || 'none'
      }`
    );
    console.warn(`Invite the bot with this URL:\n${inviteUrl}`);
  }

  const rest = new REST({ version: '10' }).setToken(DISCORD_TOKEN);
  try {
    await rest.put(
      Routes.applicationGuildCommands(readyClient.user.id, GUILD_ID),
      { body: [setupCommand.toJSON()] }
    );
    console.log(`Registered /setup slash command for guild ${GUILD_ID}`);
  } catch (err) {
    if (err.code === 50001) {
      console.error(
        `Missing Access (50001) registering /setup in guild ${GUILD_ID}.`
      );
      console.error(
        'Ensure GUILD_ID is your Server ID and re-invite the bot with BOTH "bot" and "applications.commands" scopes:'
      );
      console.error(inviteUrl);
    } else {
      console.error('Failed to register /setup command:', err);
    }
  }
});

client.on(Events.InteractionCreate, async (interaction) => {
  if (!interaction.isChatInputCommand() || interaction.commandName !== 'setup') {
    return;
  }

  if (!interaction.inGuild() || !interaction.guild) {
    await interaction.reply({
      content: 'This command can only be used inside a Discord server.',
      flags: MessageFlags.Ephemeral,
    });
    return;
  }

  if (interaction.guildId !== GUILD_ID) {
    await interaction.reply({
      content: 'This bot is configured for a different GUILD_ID.',
      flags: MessageFlags.Ephemeral,
    });
    return;
  }

  const isOwner = interaction.user.id === interaction.guild.ownerId;
  const isAdmin = interaction.memberPermissions?.has(PermissionFlagsBits.Administrator);
  const isAllowedUser = ALLOWED_SETUP_USERS.has(interaction.user.id);

  if (!isOwner && !isAdmin && !isAllowedUser) {
    await interaction.reply({
      content: 'Only the **Server Owner**, an **Administrator**, or an authorized `SETUP_USER_IDS` user can run `/setup`.',
      flags: MessageFlags.Ephemeral,
    });
    return;
  }

  await interaction.deferReply({ flags: MessageFlags.Ephemeral });

  const summary = {
    rolesCreated: [],
    rolesExisting: [],
    categoriesCreated: [],
    categoriesExisting: [],
    channelsCreated: [],
    channelsExisting: [],
    tagsUpdated: [],
    embedsSent: [],
    warnings: [],
  };

  try {
    const rolesByKey = await ensureRoles(interaction.guild, summary);
    await ensureCategoriesAndChannels(interaction.guild, rolesByKey, summary);

    const resultEmbed = new EmbedBuilder()
      .setColor(summary.warnings.length > 0 ? COLORS.GOLD : COLORS.EMERALD)
      .setTitle('✅ Eucord Server Setup Complete')
      .addFields(
        {
          name: 'Roles',
          value: `Created: **${summary.rolesCreated.length}** | Existing: **${summary.rolesExisting.length}**`,
          inline: true,
        },
        {
          name: 'Categories',
          value: `Created: **${summary.categoriesCreated.length}** | Existing: **${summary.categoriesExisting.length}**`,
          inline: true,
        },
        {
          name: 'Channels',
          value: `Created: **${summary.channelsCreated.length}** | Existing: **${summary.channelsExisting.length}**`,
          inline: true,
        },
        {
          name: 'Starter Embeds Sent',
          value: summary.embedsSent.length > 0 ? summary.embedsSent.join(', ') : 'None (already populated)',
        }
      );

    if (summary.tagsUpdated.length > 0) {
      resultEmbed.addFields({
        name: 'Forum Tags Updated',
        value: summary.tagsUpdated.join(', '),
      });
    }

    if (summary.warnings.length > 0) {
      resultEmbed.addFields({
        name: '⚠️ Warnings',
        value: summary.warnings.join('\n').slice(0, 1024),
      });
    }

    await interaction.editReply({ embeds: [resultEmbed] });
  } catch (err) {
    console.error('Error during /setup:', err);
    await interaction.editReply({
      content: `Setup failed: ${err.message}`,
    });
  }
});

client.on(Events.GuildMemberAdd, async (member) => {
  if (member.user.bot || member.guild.id !== GUILD_ID) {
    return;
  }

  try {
    let memberRole = member.guild.roles.cache.find((r) => r.name === 'Member');
    if (!memberRole) {
      await member.guild.roles.fetch();
      memberRole = member.guild.roles.cache.find((r) => r.name === 'Member');
    }

    if (!memberRole) {
      console.warn(`Member role not found in guild ${member.guild.id}; run /setup first.`);
      return;
    }

    if (!member.roles.cache.has(memberRole.id)) {
      await member.roles.add(memberRole, 'Auto-assigned Member role on join');
    }
  } catch (err) {
    console.error(`Failed to assign Member role to ${member.user.tag}:`, err);
  }
});

client.login(DISCORD_TOKEN);
