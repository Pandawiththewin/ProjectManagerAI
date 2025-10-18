# ProjectManagerAI

AIPM Galileo - AI-powered Project Management system with Slack integration.

## Overview

This is a Node.js service that provides AI-powered project management capabilities through Slack integration, using Galileo AI for intelligent task processing and browser automation for task execution.

## Features

- **Slack Bot Integration**: Socket Mode enabled Slack bot with slash commands
- **Galileo AI Integration**: Intent parsing and log summarization
- **Browser Automation**: Automated task execution using browser-use
- **WorkOS Feature Flags**: Privacy and automation controls
- **SQLite Database**: Task and log storage
- **Daily Summaries**: Automated daily task summaries

## Commands

- `/jobboard create` - Create new project boards
- `/jobboard add <task>` - Add tasks to projects
- `/jobboard done <task>` - Mark tasks as complete
- `/jobboard summary` - Get daily task summary
- `/jobboard toggle` - Toggle automation features

## Setup

1. Copy `.env.example` to `.env` and configure your API keys
2. Install dependencies: `npm install`
3. Start the service: `npm start`

## Environment Variables

See `.env.example` for required configuration including Slack tokens, Galileo API key, WorkOS credentials, and automation service settings.