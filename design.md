# KompanionAI Mobile - Design Document

## Design Philosophy

KompanionAI is a **local-first AI companion** that prioritizes privacy and personal connection. The mobile app should feel like a first-party iOS app, following Apple Human Interface Guidelines while maintaining the brand's unique identity with **midnight blue, fuchsia, and cyan** color palette.

## Mobile-First Considerations

- **Portrait orientation (9:16)** - optimized for one-handed usage
- **Bottom navigation** - primary actions within thumb zone
- **Dark theme default** - reduces eye strain and battery usage
- **Smooth animations** - feels responsive and alive
- **Offline-first** - all data stored locally in SQLite

## Color Palette

### Primary Colors
- **Background Dark:** `#0A0E27` (Midnight Blue)
- **Primary Accent:** `#FF006E` (Fuchsia/Hot Pink)
- **Secondary Accent:** `#00F5FF` (Cyan)
- **Text Primary:** `#FFFFFF` (White)
- **Text Secondary:** `#A0AEC0` (Light Gray)
- **Card Background:** `#1A1F3A` (Dark Blue-Gray)

### Usage
- **Fuchsia:** Primary buttons, active states, important highlights
- **Cyan:** Links, secondary actions, AI message indicators
- **Midnight Blue:** Main background, creates depth

## Typography

- **Title:** 32pt, Bold, White
- **Subtitle:** 20pt, SemiBold, White
- **Body:** 16pt, Regular, White/Light Gray
- **Caption:** 14pt, Regular, Light Gray

## Screen List and Layout

### 1. Chat Screen (Home/Default)
**Primary Content:**
- Full-screen chat interface with message bubbles
- User messages: Right-aligned, fuchsia background
- AI messages: Left-aligned, dark card background with cyan accent
- Message input at bottom with microphone and send buttons

**Functionality:**
- Send text messages
- Voice input (microphone button)
- Auto-scroll to latest message
- Function call indicators (web search, memory save, etc.)
- Image generation display

**Layout:**
- Top: Header with "KompanionAI" title and settings icon
- Middle: Scrollable message list
- Bottom: Input bar with mic, text field, send button (in thumb zone)

### 2. Memory Screen
**Primary Content:**
- Tabbed interface with memory categories:
  - **Core:** Read-only AI personality/identity
  - **Notebook:** 10 user-editable entries
  - **Contacts:** Saved contact information
  - **Experience:** AI-managed memories (searchable)

**Functionality:**
- View and edit notebook entries
- Search across all memories
- Token usage display
- Individual save buttons for each entry

**Layout:**
- Top: Tabs for memory categories
- Middle: Scrollable content area with text fields
- Bottom: Save button (sticky)

### 3. Tools Screen
**Primary Content:**
- Grid of tool cards:
  - **Calendar:** View/create events
  - **Web Search:** Manual search trigger
  - **Image Generator:** Create images
  - **File Manager:** View saved files

**Functionality:**
- Quick access to advanced features
- Calendar event list and creation
- Manual web search
- Image generation interface

**Layout:**
- Grid of cards (2 columns)
- Each card has icon, title, description
- Tap to open tool detail screen

### 4. Settings Screen
**Primary Content:**
- Grouped settings list:
  - **AI Settings:** OpenRouter API key, model selection
  - **Calendar:** Google OAuth status, connect/disconnect
  - **Voice:** TTS toggle, voice selection
  - **Email:** SMTP/IMAP configuration (optional)
  - **Data:** Export/import, clear data

**Functionality:**
- API key input (secure)
- Model picker (4 presets + custom)
- OAuth connection flow
- Data management

**Layout:**
- Grouped list with sections
- Text inputs for API keys
- Toggle switches for features
- Action buttons for OAuth and data operations

### 5. Calendar Detail Screen (Modal)
**Primary Content:**
- Upcoming events list
- Event creation form

**Functionality:**
- View next 7 days of events
- Create new events with natural language
- Edit/delete events

**Layout:**
- Top: "Upcoming Events" header with close button
- Middle: Event list with date/time/title
- Bottom: "Create Event" button

## Key User Flows

### Flow 1: First-Time Setup
1. User opens app → Welcome screen
2. Tap "Get Started" → Settings screen
3. Enter OpenRouter API key
4. Select AI model
5. (Optional) Connect Google Calendar via OAuth
6. Navigate to Chat screen → Ready to use

### Flow 2: Chat with AI
1. User on Chat screen
2. Type message or tap mic for voice input
3. Send message
4. AI processes and responds
5. If function called (e.g., web search), show indicator
6. Display AI response with any generated content

### Flow 3: Manage Memory
1. User taps Memory tab
2. Select Notebook tab
3. Tap on an entry to edit
4. Type notes/instructions
5. Tap Save
6. See confirmation toast

### Flow 4: Create Calendar Event
1. User in Chat screen
2. Say "Create a meeting tomorrow at 2pm"
3. AI calls calendar function
4. Event created automatically
5. Confirmation shown in chat
6. User can view in Tools → Calendar

### Flow 5: Connect Google Calendar
1. User goes to Settings
2. Tap "Connect Google Calendar"
3. OAuth flow opens in browser
4. User logs in and grants permissions
5. Redirected back to app
6. Calendar connected, status shown in Settings

## Component Design Patterns

### Message Bubble
- Rounded corners (16pt)
- Padding: 12pt vertical, 16pt horizontal
- Max width: 80% of screen
- User: Right-aligned, fuchsia background
- AI: Left-aligned, dark card background

### Input Bar
- Fixed at bottom (above safe area)
- Height: 56pt (within thumb zone)
- Background: Card background color
- Border radius: 28pt (pill shape)
- Icons: 24pt, white/cyan

### Tab Bar
- Bottom navigation (4 tabs max)
- Icons: 28pt, filled style
- Active: Fuchsia color
- Inactive: Gray
- Labels: 12pt caption text

### Cards (Tools Screen)
- Border radius: 16pt
- Background: Card background color
- Padding: 16pt
- Icon: 48pt at top
- Title: 18pt semibold
- Description: 14pt regular

### Settings List Items
- Height: 56pt minimum
- Divider between items
- Left: Label text
- Right: Value/toggle/chevron
- Tap area: Full width

## Animation Guidelines

- **Message appearance:** Fade in + slide up (200ms)
- **Tab switch:** Cross-fade (150ms)
- **Button press:** Scale down to 0.95 (100ms)
- **Sheet modal:** Slide up from bottom (300ms)
- **Loading indicator:** Pulsing dot animation

## Accessibility

- All touch targets: Minimum 44pt
- Text contrast: WCAG AA compliant
- Voice input: Always available
- TTS: Optional for AI responses
- Screen reader support: Proper labels on all interactive elements

## Technical Notes

- **Database:** SQLite for local storage
- **Sync:** Optional future feature (not in MVP)
- **Offline:** Fully functional without internet (except API calls)
- **Security:** API keys stored securely in device keychain
- **Performance:** Message list virtualized for large conversations
