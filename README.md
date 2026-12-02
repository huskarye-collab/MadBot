# 🌌 MadBot

A Modern Galaxy-themed Discord ticket bot built with Discord.js v14.

## Features
- Private support ticket channels
- Modal-based ticket reason
- Staff-only close and delete controls
- Transcript export
- Optional transcript log channel
- Galaxy-themed embeds

## Commands
- `/panel` — post the ticket panel (Manage Server permission)
- `/ticketinfo` — show bot information

## Requirements
- Node.js 20+
- Discord application and bot
- A Discord server where you can manage channels and roles

## Local setup
1. Clone this repository.
2. Run `npm install`.
3. Copy `.env.example` to `.env`.
4. Fill in the environment variables.
5. Run `npm run deploy` once to register guild commands.
6. Run `npm start`.

## Environment variables
- `DISCORD_TOKEN` — bot token (secret)
- `CLIENT_ID` — Discord application ID
- `GUILD_ID` — server ID for guild command registration
- `SUPPORT_ROLE_ID` — optional staff role ID
- `TICKET_CATEGORY_ID` — optional category ID for new tickets
- `LOG_CHANNEL_ID` — optional channel ID for deletion transcript logs

Never commit your real `.env` file or share your bot token.

## Railway
Connect this GitHub repository to a Railway service, set the environment variables in Railway, and use `npm start` as the start command. To register commands, run `npm run deploy` from a terminal with the same variables configured.

## Permissions
Invite the bot with:
- Manage Channels
- View Channels
- Send Messages
- Read Message History
- Embed Links
- Attach Files

Administrator is not required.
