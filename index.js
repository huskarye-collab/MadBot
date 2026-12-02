require("dotenv").config();

const {
  Client,
  GatewayIntentBits,
  PermissionFlagsBits,
  ChannelType,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  AttachmentBuilder
} = require("discord.js");

const required = ["DISCORD_TOKEN"];
for (const key of required) {
  if (!process.env[key]) {
    console.error(`Missing environment variable: ${key}`);
    process.exit(1);
  }
}

const client = new Client({
  intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages]
});

const COLORS = {
  purple: 0x8B5CF6,
  blue: 0x2563EB,
  red: 0xEF4444
};

function isStaff(member) {
  if (!member) return false;
  return member.permissions?.has(PermissionFlagsBits.Administrator) ||
    Boolean(process.env.SUPPORT_ROLE_ID &&
      member.roles?.cache?.has(process.env.SUPPORT_ROLE_ID));
}

function ticketPanel() {
  const embed = new EmbedBuilder()
    .setColor(COLORS.purple)
    .setTitle("🌌 MADBOT SUPPORT CENTER")
    .setDescription(
      "Welcome to **MadBot Support**!\n\n" +
      "Need assistance? Our support team is ready to help.\n\n" +
      "🎫 **Open a Ticket**\n" +
      "Press the button below to create a private support channel.\n\n" +
      "🔒 Your conversation is visible only to you and authorized staff."
    )
    .addFields(
      { name: "⚡ Support", value: "Friendly assistance", inline: true },
      { name: "🔐 Privacy", value: "Private channels", inline: true },
      { name: "🌌 Theme", value: "Modern Galaxy", inline: true }
    )
    .setFooter({ text: "MadBot • Galaxy Support System" })
    .setTimestamp();

  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId("madbot:open")
      .setLabel("Open Ticket")
      .setEmoji("🎫")
      .setStyle(ButtonStyle.Primary)
  );

  return { embeds: [embed], components: [row] };
}

function ticketControls() {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId("madbot:close")
      .setLabel("Close Ticket")
      .setEmoji("🔒")
      .setStyle(ButtonStyle.Danger),
    new ButtonBuilder()
      .setCustomId("madbot:transcript")
      .setLabel("Transcript")
      .setEmoji("📄")
      .setStyle(ButtonStyle.Secondary),
    new ButtonBuilder()
      .setCustomId("madbot:delete")
      .setLabel("Delete Ticket")
      .setEmoji("🗑️")
      .setStyle(ButtonStyle.Secondary)
  );
}

async function findOpenTicket(guild, userId) {
  const channels = await guild.channels.fetch();
  return channels.find(channel =>
    channel?.type === ChannelType.GuildText &&
    channel.topic === `madbot-owner:${userId}`
  );
}

async function createTranscript(channel) {
  const collected = [];
  let before;

  while (collected.length < 1000) {
    const batch = await channel.messages.fetch({
      limit: Math.min(100, 1000 - collected.length),
      ...(before ? { before } : {})
    });
    if (!batch.size) break;
    collected.push(...batch.values());
    before = batch.last().id;
    if (batch.size < 100) break;
  }

  collected.reverse();
  const lines = collected.map(message => {
    const attachments = [...message.attachments.values()]
      .map(file => file.url).join(", ");
    return `[${message.createdAt.toISOString()}] ${message.author.tag}: ${message.content}${attachments ? ` | Attachments: ${attachments}` : ""}`;
  });

  const content =
    `MADBOT TICKET TRANSCRIPT\nChannel: ${channel.name}\nGenerated: ${new Date().toISOString()}\n\n` +
    lines.join("\n");

  return new AttachmentBuilder(Buffer.from(content, "utf8"), {
    name: `${channel.name}-transcript.txt`
  });
}

async function sendLog(guild, attachment, description) {
  const logId = process.env.LOG_CHANNEL_ID;
  if (!logId) return;

  const logChannel = await guild.channels.fetch(logId).catch(() => null);
  if (logChannel?.isTextBased()) {
    await logChannel.send({
      embeds: [
        new EmbedBuilder()
          .setColor(COLORS.blue)
          .setTitle("📋 MadBot Ticket Log")
          .setDescription(description)
          .setTimestamp()
      ],
      files: [attachment]
    });
  }
}

client.once("ready", () => {
  console.log(`MadBot is online as ${client.user.tag}`);
  client.user.setActivity("Galaxy Support Tickets");
});

client.on("interactionCreate", async interaction => {
  try {
    if (interaction.isChatInputCommand()) {
      if (interaction.commandName === "panel") {
        if (!isStaff(interaction.member)) {
          return interaction.reply({
            content: "❌ You need staff permissions to post the ticket panel.",
            ephemeral: true
          });
        }

        await interaction.channel.send(ticketPanel());
        return interaction.reply({
          content: "🌌 MadBot ticket panel posted!",
          ephemeral: true
        });
      }

      if (interaction.commandName === "ticketinfo") {
        return interaction.reply({
          embeds: [
            new EmbedBuilder()
              .setColor(COLORS.purple)
              .setTitle("🌌 MadBot")
              .setDescription(
                "**Version 1.0.0**\n\n" +
                "🎫 Private support tickets\n" +
                "🔒 Close controls\n" +
                "📄 Transcript exports\n" +
                "👮 Staff permissions\n" +
                "🌌 Modern Galaxy theme"
              )
              .setFooter({ text: "MadBot Galaxy Support" })
          ],
          ephemeral: true
        });
      }
    }

    if (interaction.isButton() && interaction.customId === "madbot:open") {
      const modal = new ModalBuilder()
        .setCustomId("madbot:reason")
        .setTitle("🌌 Open a Support Ticket");

      const reason = new TextInputBuilder()
        .setCustomId("reason")
        .setLabel("What do you need help with?")
        .setPlaceholder("Describe your question or issue...")
        .setStyle(TextInputStyle.Paragraph)
        .setMinLength(5)
        .setMaxLength(1000)
        .setRequired(true);

      modal.addComponents(new ActionRowBuilder().addComponents(reason));
      return interaction.showModal(modal);
    }

    if (interaction.isModalSubmit() && interaction.customId === "madbot:reason") {
      await interaction.deferReply({ ephemeral: true });

      const guild = interaction.guild;
      if (!guild) return interaction.editReply("❌ Server not found.");

      const existing = await findOpenTicket(guild, interaction.user.id);
      if (existing) {
        return interaction.editReply(`❌ You already have an open ticket: ${existing}`);
      }

      const reason = interaction.fields.getTextInputValue("reason");
      const overwrites = [
        {
          id: guild.roles.everyone.id,
          deny: [PermissionFlagsBits.ViewChannel]
        },
        {
          id: interaction.user.id,
          allow: [
            PermissionFlagsBits.ViewChannel,
            PermissionFlagsBits.SendMessages,
            PermissionFlagsBits.ReadMessageHistory,
            PermissionFlagsBits.AttachFiles
          ]
        },
        {
          id: client.user.id,
          allow: [
            PermissionFlagsBits.ViewChannel,
            PermissionFlagsBits.SendMessages,
            PermissionFlagsBits.ReadMessageHistory,
            PermissionFlagsBits.ManageChannels,
            PermissionFlagsBits.AttachFiles
          ]
        }
      ];

      if (process.env.SUPPORT_ROLE_ID) {
        overwrites.push({
          id: process.env.SUPPORT_ROLE_ID,
          allow: [
            PermissionFlagsBits.ViewChannel,
            PermissionFlagsBits.SendMessages,
            PermissionFlagsBits.ReadMessageHistory,
            PermissionFlagsBits.AttachFiles
          ]
        });
      }

      const categoryId = process.env.TICKET_CATEGORY_ID;
      if (categoryId) {
        const category = await guild.channels.fetch(categoryId).catch(() => null);
        if (!category || category.type !== ChannelType.GuildCategory) {
          return interaction.editReply("❌ The configured ticket category is invalid.");
        }
      }

      const safeUsername = interaction.user.username
        .toLowerCase().replace(/[^a-z0-9-]/g, "-").slice(0, 70) || "user";

      const channel = await guild.channels.create({
        name: `ticket-${safeUsername}`,
        type: ChannelType.GuildText,
        topic: `madbot-owner:${interaction.user.id}`,
        ...(categoryId ? { parent: categoryId } : {}),
        permissionOverwrites: overwrites
      });

      const embed = new EmbedBuilder()
        .setColor(COLORS.purple)
        .setTitle("🌌 MADBOT SUPPORT TICKET")
        .setDescription(
          `Welcome ${interaction.user}!\n\n` +
          "Your private support ticket has been created.\n\n" +
          `**Your issue:**\n${reason}\n\n` +
          "Our support team will assist you soon."
        )
        .addFields(
          { name: "👤 Ticket Owner", value: `${interaction.user}`, inline: true },
          { name: "📌 Status", value: "Open", inline: true }
        )
        .setFooter({ text: "MadBot • Galaxy Support" })
        .setTimestamp();

      await channel.send({
        content: `${interaction.user}${process.env.SUPPORT_ROLE_ID ? ` <@&${process.env.SUPPORT_ROLE_ID}>` : ""}`,
        embeds: [embed],
        components: [ticketControls()]
      });

      return interaction.editReply(`✅ Your ticket has been created: ${channel}`);
    }

    if (interaction.isButton() &&
        ["madbot:close", "madbot:transcript", "madbot:delete"].includes(interaction.customId)) {
      const channel = interaction.channel;
      const guild = interaction.guild;

      if (!channel || channel.type !== ChannelType.GuildText ||
          !channel.topic?.startsWith("madbot-owner:")) {
        return interaction.reply({
          content: "❌ This is not a MadBot ticket channel.",
          ephemeral: true
        });
      }

      const ownerId = channel.topic.slice("madbot-owner:".length);
      const staff = isStaff(interaction.member);
      const owner = interaction.user.id === ownerId;

      if (!owner && !staff) {
        return interaction.reply({
          content: "❌ You are not allowed to manage this ticket.",
          ephemeral: true
        });
      }

      if (interaction.customId === "madbot:close") {
        if (!staff) {
          return interaction.reply({
            content: "❌ Only support staff can close tickets.",
            ephemeral: true
          });
        }

        await interaction.deferReply();
        await channel.permissionOverwrites.edit(ownerId, {
          SendMessages: false
        });

        const closedEmbed = new EmbedBuilder()
          .setColor(COLORS.red)
          .setTitle("🔒 Ticket Closed")
          .setDescription(`This ticket was closed by ${interaction.user}. A staff member can still manage it.`)
          .setTimestamp();

        return interaction.editReply({ embeds: [closedEmbed] });
      }

      if (interaction.customId === "madbot:transcript") {
        await interaction.deferReply({ ephemeral: true });
        const transcript = await createTranscript(channel);
        await interaction.editReply({
          content: "📄 Your ticket transcript is attached.",
          files: [transcript]
        });
        return;
      }

      if (interaction.customId === "madbot:delete") {
        if (!staff) {
          return interaction.reply({
            content: "❌ Only support staff can delete tickets.",
            ephemeral: true
          });
        }

        await interaction.deferReply({ ephemeral: true });
        const transcript = await createTranscript(channel);
        await sendLog(guild, transcript, `Ticket ${channel.name} deleted by ${interaction.user.tag}`);
        await interaction.editReply("🗑️ Transcript sent to logs (if configured). Deleting ticket in 5 seconds.");

        setTimeout(() => {
          channel.delete("Ticket deleted by MadBot staff").catch(console.error);
        }, 5000);
      }
    }
  } catch (error) {
    console.error("MadBot interaction error:", error);
    const response = { content: "❌ Something went wrong. Please try again or contact staff.", ephemeral: true };
    if (interaction.deferred || interaction.replied) {
      await interaction.followUp(response).catch(() => {});
    } else {
      await interaction.reply(response).catch(() => {});
    }
  }
});

client.login(process.env.DISCORD_TOKEN);
