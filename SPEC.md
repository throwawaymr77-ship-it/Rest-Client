# REST Client Desktop Application - Specification

## 1. Project Overview

**Project Name**: RestClient Desktop
**Type**: Desktop REST API Client Application
**Core Feature Summary**: A full-featured REST API client similar to Postman, with OAuth2.0 support for Keycloak and ADFS/EntraID, local SQLite storage for request history, and a built-in OAuth callback server.
**Target Users**: Developers, QA engineers, and API testers who need to test REST APIs with OAuth2.0 authentication.

---

## 2. UI/UX Specification

### 2.1 Layout Structure

**Window Model**:
- Main Window: Primary application window (1200x800 minimum, resizable)
- OAuth Configuration Dialog: Modal dialog for configuring OAuth settings
- Settings Dialog: Modal for app preferences
- Response Viewer: Expandable panel for viewing large responses

**Layout Areas**:
```
┌─────────────────────────────────────────────────────────────────┐
│  Title Bar (Custom) - App Name | Minimize | Maximize | Close       │
├─────────────────────────────────────────────────────────────────┤
│  Menu Bar - File | Edit | View | Collections | OAuth | Help      │
├────────────────┬────────────────────────────────────────────────┤
│                │  Toolbar                                      │
│   Collections  │  [Method▼] [URL Input...............] [Send]   │
│   Sidebar      ├────────────────────────────────────────────────┤
│   (250px)      │  Request Panel                                │
│                │  [Params] [Headers] [Body] [Auth] [Pre-request]│
│   - History   │  ┌─────────────────────────────────────────┐     │
│   - Saved     │  │                                         │     │
│   - OAuth     │  │  Key-Value Editor / Raw Editor          │     │
│               │  │                                         │     │
│               │  └─────────────────────────────────────────┘     │
│               ├────────────────────────────────────────────────┤
│               │  Response Panel                                │
│               │  [Body] [Headers] [Cookies] [Timeline]          │
│               │  Status: 200 OK | Time: 150ms | Size: 2.1KB     │
│               │  ┌─────────────────────────────────────────┐     │
│               │  │                                         │     │
│               │  │  Response Body (JSON/XML/HTML/Text)      │     │
│               │  │                                         │     │
│               │  └─────────────────────────────────────────┘     │
└───────────────┴────────────────────────────────────────────────┘
```

### 2.2 Visual Design

**Color Palette**:
- Primary Background: `#1E1E2E` (Dark navy)
- Secondary Background: `#282A36` (Panel background)
- Tertiary Background: `#313244` (Input fields, cards)
- Primary Accent: `#89B4FA` (Blue - interactive elements)
- Secondary Accent: `#A6E3A1` (Green - success, send button)
- Warning Accent: `#F9E2AF` (Yellow - warnings)
- Error Accent: `#F38BA8` (Red - errors)
- Text Primary: `#CDD6F4` (Light gray)
- Text Secondary: `#A6ADC8` (Muted gray)
- Text Muted: `#6C7086` (Placeholder text)
- Border Color: `#45475A` (Subtle borders)

**Typography**:
- Font Family: `'Segoe UI', 'Inter', -apple-system, sans-serif`
- Monospace: `'JetBrains Mono', 'Fira Code', 'Consolas', monospace`
- Headings: 18px (H1), 16px (H2), 14px (H3)
- Body: 13px
- Code/JSON: 12px monospace

**Spacing System**:
- Base unit: 4px
- Small: 8px
- Medium: 16px
- Large: 24px
- XLarge: 32px

**Visual Effects**:
- Box shadows: `0 4px 6px rgba(0, 0, 0, 0.3)` (elevated elements)
- Border radius: 6px (buttons, inputs), 8px (panels), 12px (modals)
- Transitions: 150ms ease-in-out (all interactive elements)
- Scrollbar: Custom thin scrollbar matching theme

### 2.3 Components

**Buttons**:
- Primary: `#89B4FA` background, `#1E1E2E` text
- Secondary: transparent, `#89B4FA` border
- Danger: `#F38BA8` background
- States: hover (10% lighter), active (10% darker), disabled (50% opacity)

**Input Fields**:
- Background: `#313244`
- Border: 1px solid `#45475A`
- Focus: border `#89B4FA`
- Placeholder: `#6C7086`

**Tabs**:
- Inactive: transparent background, `#A6ADC8` text
- Active: `#89B4FA` underline, `#CDD6F4` text

**Method Dropdown Colors**:
- GET: `#61AFFE` (blue)
- POST: `#49CC90` (green)
- PUT: `#Fca130` (orange)
- DELETE: `#F93E3F` (red)
- PATCH: `#9B59F6` (purple)
- OPTIONS: `#0D5AA7` (dark blue)

**Tree View (Sidebar)**:
- Folder icons: expand/collapse with animation
- Item hover: `#313244` background
- Selected: `#313244` background with left border `#89B4FA`

---

## 3. Functional Specification

### 3.1 Core Features

**Request Builder**:
1. HTTP Method Selection: GET, POST, PUT, DELETE, PATCH, HEAD, OPTIONS
2. URL Input with variable support `{{variable}}`
3. Query Parameters editor (key-value with enable/disable toggle)
4. Headers editor (key-value with common presets)
5. Body editor:
   - None
   - Form Data (multipart)
   - URL Encoded
   - Raw (JSON, XML, HTML, Text)
   - Binary (file upload)
6. Pre-request Script (JavaScript)
7. Tests (JavaScript)

**Response Viewer**:
1. Body display with syntax highlighting (JSON, XML, HTML, Text)
2. Headers display
3. Cookies display
4. Timeline/timing information
5. Status code with description
6. Response time and size

**Collections**:
1. Create/rename/delete collections
2. Create folders within collections
3. Save requests to collections
4. Export/import collections (JSON format)

**History**:
1. Auto-save all requests
2. Filter by method, status, date
3. Search by URL
4. Clear history
5. Replay from history

### 3.2 OAuth2.0 Support

**Keycloak Configuration**:
- Auth URL
- Token URL
- Client ID
- Client Secret
- Realm
- Scope
- PKCE support (optional)

**ADFS/EntraID Configuration**:
- Tenant ID
- Client ID
- Client Secret
- Authority URL
- Scope
- Redirect URI (local server)
- Resource (optional)

**OAuth Flow**:
1. Configure OAuth settings per request or globally
2. Automatic browser opening for authorization
3. Local callback server (`localhost:3456` default)
4. Token storage and refresh
5. Token injection into request headers

**Local OAuth Callback Server**:
- Express.js server running on configurable port
- Endpoint: `/oauth/callback`
- Handles authorization code exchange
- Automatically closes after token received

### 3.3 Data Layer

**SQLite Database Schema**:

```sql
-- Collections table
CREATE TABLE collections (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  description TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Folders table
CREATE TABLE folders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  collection_id INTEGER REFERENCES collections(id),
  name TEXT NOT NULL,
  parent_folder_id INTEGER REFERENCES folders(id),
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Requests table
CREATE TABLE requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  collection_id INTEGER REFERENCES collections(id),
  folder_id INTEGER REFERENCES folders(id),
  name TEXT NOT NULL,
  method TEXT NOT NULL DEFAULT 'GET',
  url TEXT NOT NULL,
  headers TEXT,
  body TEXT,
  body_type TEXT,
  pre_request_script TEXT,
  test_script TEXT,
  auth_type TEXT,
  auth_config TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- History table
CREATE TABLE history (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  method TEXT NOT NULL,
  url TEXT NOT NULL,
  headers TEXT,
  body TEXT,
  response_status INTEGER,
  response_headers TEXT,
  response_body TEXT,
  response_time INTEGER,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- OAuth configurations table
CREATE TABLE oauth_configs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  provider TEXT NOT NULL,
  config TEXT NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Settings table
CREATE TABLE settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
```

### 3.4 Key Modules Design

**Main Process Modules**:
- `main.js` - Electron main process entry
- `database.js` - SQLite operations
- `oauth-server.js` - Local OAuth callback server
- `ipc-handlers.js` - IPC communication handlers
- `logger.js` - Application logging

**Renderer Process Modules**:
- `renderer.js` - Main UI logic
- `request-builder.js` - Request construction
- `response-viewer.js` - Response display
- `oauth-manager.js` - OAuth flow management
- `collections-manager.js` - Collections CRUD

---

## 4. Acceptance Criteria

### 4.1 Functional Criteria

1. **Request Execution**: User can send any HTTP method request and receive response
2. **Response Display**: JSON responses are syntax-highlighted and collapsible
3. **Collections**: User can create, save, organize, and load requests from collections
4. **History**: All requests are automatically saved and can be replayed
5. **OAuth Keycloak**: User can configure Keycloak and successfully authenticate
6. **OAuth EntraID**: User can configure EntraID and successfully authenticate
7. **OAuth Callback**: Local server receives callback and stores tokens
8. **Persistence**: All data persists between application restarts

### 4.2 Visual Checkpoints

1. Application launches with dark theme matching color palette
2. Sidebar displays collections tree with proper icons
3. HTTP method dropdown shows colored badges
4. Request/Response panels have proper tab interface
5. JSON in response viewer is syntax highlighted
6. All buttons have proper hover/active states
7. Window controls (min/max/close) function correctly

### 4.3 Performance Criteria

1. Application starts within 3 seconds
2. Request sending completes with proper timeout
3. UI remains responsive during large response loading
4. Database operations complete within 100ms