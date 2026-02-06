# KompanionAI Mobile - Project TODO

## Project Setup
- [x] Initialize Expo mobile app project
- [x] Create design.md with interface plan
- [ ] Update app branding (name, logo, colors)
- [x] Configure theme with midnight blue, fuchsia, cyan colors

## Core UI and Navigation
- [x] Update tab bar with 4 tabs (Chat, Memory, Tools, Settings)
- [x] Add icon mappings for all tabs
- [x] Create Chat screen layout
- [x] Create Memory screen with tabs
- [x] Create Tools screen with grid layout
- [x] Create Settings screen with grouped lists
- [x] Implement safe area handling for all screens

## Local Database and Memory System
- [x] Set up SQLite database schema
- [x] Create memory tables (core, notebook, experience, conversation, contact, mental_health)
- [x] Create settings table for API keys and preferences
- [x] Create messages table for chat history
- [x] Implement database helper functions
- [x] Create memory management hooks
- [x] Implement token counting system
- [ ] Add auto-purge at 85% token threshold

## Chat Functionality
- [ ] Build message list component with virtualization
- [ ] Create message bubble components (user/AI)
- [ ] Implement chat input bar with text field
- [ ] Add microphone button for voice input
- [ ] Implement send message functionality
- [ ] Add message persistence to database
- [ ] Implement auto-scroll to latest message
- [ ] Add loading indicators for AI responses

## OpenRouter LLM Integration
- [x] Create OpenRouter API client
- [x] Implement chat completion with streaming
- [x] Add model selection (4 presets + custom)
- [x] Implement context injection from memory
- [x] Add error handling for API failures
- [x] Add Google Gemini API support as alternative
- [x] Add API provider selection (OpenRouter or Gemini)
- [ ] Implement function calling architecture
- [ ] Add visual feedback for function execution

## Settings Screen
- [x] Add OpenRouter API key input field
- [x] Add model selection picker
- [x] Add custom model text input
- [ ] Add Google Calendar OAuth status display
- [ ] Add connect/disconnect calendar buttons
- [ ] Add TTS toggle
- [ ] Add data export/import buttons
- [ ] Add clear data confirmation dialog
- [x] Store all settings in local database

## Memory Management
- [ ] Add user naming feature for their Kompanion
- [ ] Build AI core memory (AI-owned, private)
- [ ] Create user's 10 notebook entries (editable)
- [ ] Add reset ALL memory button with confirmation
- [ ] Update chat to use Kompanion name
- [ ] NO UI for viewing AI memory (it's private)

## MemoryKeep System (Context Preservation)
- [x] Add token threshold settings per model
- [ ] Add custom token threshold input for custom models (in settings)
- [x] Implement real-time token counter in chat
- [x] Build 85% threshold trigger in chat UI
- [x] Build extraction prompt for full conversation scan
- [x] Extract contacts from full conversation
- [x] Extract experiences from full conversation
- [x] Extract important facts to memory
- [x] Save last 5 exchanges OR 20 lines to mental_health
- [x] Auto-clear conversation history function
- [x] Inject mental_health into system prompt
- [x] Add visual token usage indicator (progress bar)
- [x] Integrate extraction into chat flow

## Search Integration (Always On)
- [x] Integrate DuckDuckGo search for OpenRouter
- [x] Integrate Google Search API for Gemini
- [x] Auto-fallback to DuckDuckGo if Google quota exhausted
- [x] AI autonomously decides when to search
- [x] No user toggle (always enabled, free, necessary)

## Function Calling
- [x] Build function calling infrastructure
- [x] Add web_search function
- [x] Integrate function calling into OpenRouter
- [x] Integrate function calling into Gemini
- [x] Handle function execution in chat flow
- [ ] Add calendar functions (after OAuth setup)
- [ ] Add user toggle for function calling in settings

## Voice Features
- [ ] Implement voice input using device microphone
- [ ] Add speech-to-text conversion
- [ ] Implement text-to-speech for AI responses
- [ ] Add TTS toggle in settings
- [ ] Add mic mute/unmute functionality

## Google Calendar Integration
- [ ] Deploy existing Node.js backend to Vercel
- [ ] Configure OAuth redirect URIs for mobile
- [ ] Implement OAuth flow in mobile app
- [ ] Store OAuth tokens securely
- [ ] Create Google Calendar API client
- [ ] Implement view upcoming events
- [ ] Implement create calendar event
- [ ] Add calendar UI in Tools screen
- [ ] Enable AI to create events from chat

## Function Calling System
- [ ] Define tool schemas for OpenRouter
- [ ] Implement search_web function
- [ ] Implement search_memory function
- [ ] Implement save_to_core_memory function
- [ ] Implement save_to_notebook function
- [ ] Implement save_to_experience function
- [ ] Implement save_to_contacts function
- [ ] Implement save_to_journey function
- [ ] Implement create_calendar_event function
- [ ] Implement view_upcoming_events function
- [ ] Implement generate_image function
- [ ] Add function execution indicators in chat

## Tools Screen
- [ ] Create Calendar tool card
- [ ] Create Web Search tool card
- [ ] Create Image Generator tool card
- [ ] Create File Manager tool card
- [ ] Implement calendar detail modal
- [ ] Implement manual web search interface
- [ ] Implement image generation interface
- [ ] Add file viewing functionality

## Image Generation
- [ ] Integrate image generation via OpenRouter
- [ ] Use black-forest-labs/flux-1.1-pro model
- [ ] Display generated images in chat
- [ ] Add save to device functionality
- [ ] Add image preview modal

## Email Features (Optional)
- [ ] Add SMTP settings in Settings screen
- [ ] Add IMAP settings in Settings screen
- [ ] Implement send email function
- [ ] Implement check emails function
- [ ] Store email configuration in database

## Testing and Polish
- [ ] Test all user flows end-to-end
- [ ] Test OAuth flow on Android device
- [ ] Verify all buttons and navigation work
- [ ] Test offline functionality
- [ ] Test with different screen sizes
- [ ] Add loading states for all async operations
- [ ] Add error messages for failed operations
- [ ] Add success toasts for completed actions

## Branding and Assets
- [ ] Generate custom app icon with fuchsia/cyan theme
- [ ] Update app name to "KompanionAI"
- [ ] Update splash screen
- [ ] Add app logo to header
- [ ] Update Android adaptive icon

## Documentation
- [ ] Document OAuth setup for Android
- [ ] Document OpenRouter API key setup
- [ ] Create user guide for first-time setup
- [ ] Document backend deployment to Vercel

## Final Delivery
- [ ] Create first checkpoint
- [ ] Test on Android device/emulator
- [ ] Generate SHA-1 fingerprint for OAuth
- [ ] Provide Google Cloud Console setup instructions
- [ ] Deliver final app package

## Google OAuth Integration
- [x] Add backend URL configuration
- [x] Create Google OAuth helper functions
- [x] Add OAuth flow to Settings screen
- [x] Store OAuth tokens in database
- [x] Implement token refresh logic
- [x] Add Google Calendar API functions
- [ ] Add Google Drive API functions
- [x] Add Gmail API functions
- [ ] Update function calling to include Google APIs

## Manual Email Configuration (Hostinger, etc.)
- [ ] Add manual email settings section to Settings screen
- [ ] Add IMAP configuration fields (server, port, username, password)
- [ ] Add SMTP configuration fields (server, port, username, password)
- [ ] Store email credentials securely in database
- [ ] Create IMAP client for reading emails
- [ ] Create SMTP client for sending emails
- [ ] Add email functions to function calling system
- [ ] Test with Hostinger email

## OAuth Mobile Redirect Fix
- [ ] Fix Google OAuth callback to work with mobile (not localhost)
- [ ] Update backend to return tokens in redirect URL for mobile
- [ ] Test OAuth flow end-to-end on mobile device

## Integrate Google APIs into Function Calling
- [x] Add Gmail functions to function calling system (read, send, search)
- [x] Add Calendar functions to function calling system (read, create, update events)
- [ ] Add Drive functions to function calling system (list, read files)
- [ ] Test AI can read Gmail
- [ ] Test AI can send emails
- [ ] Test AI can create calendar events

## Fix Settings OAuth Button
- [ ] Fix "OAuth failed - no URL returned" error in Settings screen
- [ ] Test Google OAuth connection from Settings

## Fix Mobile OAuth Token Parsing
- [x] Fix mobile app to parse tokens from OAuth callback URL
- [x] Store tokens in database after successful OAuth
- [x] Update Settings screen to show connected status
