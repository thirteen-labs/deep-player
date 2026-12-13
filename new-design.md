# Deep Player — Complete UI/UX Design Specification

**Product:** Deep Player  
**Platform:** Android and iOS  
**Framework:** React Native + Expo  
**Styling:** NativeWind (Tailwind CSS)  
**Design Language:** Dark Cinematic · Glassmorphism · Premium Media Experience  
**Primary Accent:** Electric Violet / Indigo  
**Document Type:** UI/UX Design & Implementation Specification

---

## Status

- **Adopted:** 2026-12-12
- **Owner:** Deep Player product team
- **Location:** `new-design.md` (repo root) — canonical UI/UX spec for the renovation.
- **Implementation order:** Design tokens → shared primitives (TopBar, FloatingTabBar, GlassCard, IconButton, BottomSheet) → screen-by-screen adoption (Folders/Smart Lists, Music, Videos, Players, Settings, Vault).
- **Implementation status (2026-12-12):**
  - Slice 1 — design tokens, shared chrome/primitives, Folders screen (§§4–6): done.
  - Slice 2 — Inter font wiring (§2.3), Music (§7), Videos (§8), players (§§10–11), Settings (§14): done.
  - Slice 3 — full Iconoir → Solar icon sweep (sole exception: the AppLogo `SineWave` brand glyph, no Solar equivalent), Vault polish (§15), dedicated Continue Watching rail on the Videos tab (§8.4): done.
  - Gates: `npm run typecheck` and `npm run lint` pass. All changes are uncommitted working-tree edits; `assets/fonts/` (Inter TTFs) is new and untracked.

---

## 1. Design Philosophy

Deep Player is a premium, media-first application for discovering, organizing, and playing locally stored music and videos.

The interface should feel sophisticated, immersive, responsive, and effortless to navigate.

The design should follow these principles:

1. Media comes first. Artwork and video thumbnails should receive the most visual attention.
2. Minimal interface chrome. Avoid unnecessary borders, labels, and decorative elements.
3. Consistent visual language. All screens must share the same design system.
4. Purposeful glassmorphism. Use translucent surfaces to establish depth, not as decoration everywhere.
5. Strong visual hierarchy. Important actions and information should be immediately recognizable.
6. Smooth interactions. Transitions, sheets, navigation, and playback controls should feel natural.
7. Accessibility. Every icon-only control must have an accessible label.

### Visual direction

- Deep black backgrounds.
- Dark navy and charcoal surfaces.
- Electric violet and indigo gradients.
- Subtle blue highlights.
- Soft glass surfaces.
- Rounded cards and continuous corners.
- Carefully controlled shadows and glow.
- Crisp white typography.
- Muted lavender secondary text.

The application should not look excessively neon. Purple should emphasize important interactions rather than dominate every surface.

---

## 2. Design System

## 2.1 Color palette

Use centralized design tokens. Never scatter hardcoded colors throughout components.

### Background colors

| Token | Hex | Usage |
|---|---|---|
| background | #070711 | Main application background |
| background-secondary | #0B0B19 | Secondary backgrounds |
| background-elevated | #111124 | Elevated surfaces |
| background-player | #080816 | Player background |
| background-overlay | #000000 | Modal backdrop |

### Surface colors

| Token | Hex | Usage |
|---|---|---|
| surface-primary | #141427 | Main cards |
| surface-secondary | #1B1B32 | Secondary cards |
| surface-tertiary | #22223C | Selected or elevated surfaces |
| surface-glass | rgba(25,25,50,0.82) | Glass navigation |
| surface-input | #19192E | Search fields |
| surface-sheet | #17172B | Bottom sheets |

### Accent colors

| Token | Hex | Usage |
|---|---|---|
| primary | #8B35FF | Primary purple |
| primary-light | #A75CFF | Highlights |
| primary-dark | #5C16D6 | Dark gradient |
| secondary | #315BFF | Indigo accent |
| accent-blue | #248BFF | Secondary highlights |
| accent-cyan | #21C5F5 | Informational accents |
| success | #42D77D | Success and selected sort |
| danger | #FF4565 | Errors and destructive actions |
| warning | #FFB547 | Warnings |

### Typography colors

| Token | Hex | Usage |
|---|---|---|
| text-primary | #FFFFFF | Main text |
| text-secondary | #C1BEDA | Secondary text |
| text-muted | #85839F | Supporting text |
| text-disabled | #55546D | Disabled text |
| text-accent | #B58AFF | Accent text |

## 2.2 Gradients

Use gradients sparingly and consistently.

**Primary action gradient:**
- Start: #951BFF
- End: #315BFF
- Direction: 110 degrees.

**Purple glow gradient:**
- Start: #8D22FF
- Middle: #5817C9
- End: transparent.

**Player background:**
- Top: #101027
- Middle: #090916
- Bottom: #05050C.

**Selected navigation:**
- Background: rgba(117, 42, 255, 0.30)
- Border: rgba(165, 105, 255, 0.30).

## 2.3 Typography

Use Inter as the preferred typeface, with a system sans-serif fallback.

| Element | Size | Weight |
|---|---:|---|
| Main screen heading | 28–32 | Bold |
| Secondary heading | 22–24 | Semibold |
| Card title | 16–18 | Semibold |
| Track title | 14–16 | Medium |
| Body text | 14 | Regular |
| Supporting text | 12–13 | Regular |
| Navigation label | 11–12 | Medium |
| Metadata | 11–12 | Regular |
| Large player title | 22–26 | Bold |
| Player artist | 14–16 | Regular |

Use consistent line heights:
- Headings: 1.2
- Body: 1.45
- Metadata: 1.4

Do not make every piece of text bold.

## 2.4 Spacing system

Use a 4-point spacing scale.

| Token | Size |
|---|---:|
| xs | 4dp |
| sm | 8dp |
| md | 12dp |
| base | 16dp |
| lg | 20dp |
| xl | 24dp |
| 2xl | 32dp |
| 3xl | 40dp |
| 4xl | 48dp |

Recommended screen padding: 20dp.

On compact screens, allow 16dp.

On wider screens, use 24–28dp.

## 2.5 Border radius

| Component | Radius |
|---|---:|
| Small icon button | 12dp |
| Input fields | 16dp |
| Small cards | 16dp |
| Standard cards | 22dp |
| Large media cards | 26dp |
| Bottom sheets | 28dp |
| Floating navigation | 32dp |
| Circular buttons | 999dp |

Prefer continuous rounded corners.

## 2.6 Iconography

Use Solar icons consistently throughout the application.

Recommended icon sizes:

| Component | Size |
|---|---:|
| Inline metadata | 14–16dp |
| Small actions | 18dp |
| Standard actions | 20–22dp |
| Navigation icons | 23–25dp |
| Large feature icons | 28–32dp |
| Empty-state illustrations | 48–64dp |

Icon buttons must have a minimum interactive area of 44x44dp, preferably 48x48dp.

---

## 3. Global Application Layout

All primary screens share the same structural layout.

## 3.1 Screen structure

1. Device status bar.
2. Transparent or subtly tinted top bar.
3. Screen heading and actions.
4. Scrollable screen content.
5. Compact now-playing component when applicable.
6. Floating bottom navigation.

The content must scroll behind or above the floating navigation without being obscured.

Use safe-area insets for all edge-to-edge layouts.

## 3.2 TopBar component

The shared TopBar must support:

- App logo.
- Back navigation.
- Screen title.
- Search.
- Sorting.
- View options.
- Additional actions.

### Dimensions

| Property | Value |
|---|---:|
| Height | 56dp |
| Horizontal padding | 20dp |
| Logo | 32x32dp |
| Action button | 44x44dp |
| Icon | 21dp |
| Action spacing | 8dp |

The logo should disappear or reduce in prominence on narrow screens when necessary.

Screen titles must remain visible.

Use icon-only controls with accessible labels.

## 3.3 Floating bottom navigation

The navigation contains four destinations:

- Folders
- Music
- Videos
- Settings

### Dimensions

| Property | Value |
|---|---:|
| Height | 72dp |
| Horizontal margin | 16dp |
| Bottom safe-area spacing | 8–12dp |
| Corner radius | 32dp |
| Icon size | 24dp |
| Label size | 11dp |
| Item width | Equal distribution |

### Appearance

- Dark translucent glass background.
- Subtle violet border.
- Soft shadow.
- Active item receives a violet translucent background.
- Active icon becomes brighter and slightly more prominent.
- Inactive items remain muted.

The navigation should float above screen content rather than occupy a permanent opaque bottom bar.

Use an absolute-positioned container with safe-area-aware bottom positioning.

---

## 4. Folders Screen — Smart Video Lists

The Folders screen is primarily a smart-list dashboard for videos.

It is not simply a filesystem browser.

It provides intelligent collections that automatically organize videos based on activity, metadata, and user preferences.

## 4.1 Screen hierarchy

Top to bottom:

1. TopBar.
2. Folders heading.
3. Segmented navigation.
4. Smart-list collection.
5. New List action.
6. Floating bottom navigation.

## 4.2 Header

Title: Folders

Actions:
- Sort.
- View options.
- Search.

### Dimensions

- Heading: 32dp.
- Header spacing: 16dp.
- Horizontal padding: 20dp.
- TopBar height: 56dp.

## 4.3 Segmented navigation

Three destinations:

- Smart Lists
- Folders
- Storage

### Dimensions

| Property | Value |
|---|---:|
| Height | 48dp |
| Border radius | 26dp |
| Horizontal spacing | 10dp |
| Icon | 20dp |
| Label | 14dp |
| Internal padding | 12dp |

The active segment uses the purple-to-indigo gradient.

Inactive segments use dark elevated surfaces.

## 4.4 Smart-list cards

Default collections:

### Continue Watching

- Thumbnail from the most recently watched video.
- Play icon.
- Description: Resume where you left off.
- Number of videos.
- Total remaining duration where available.
- Progress information.

### Favorites

- Representative video thumbnail.
- Heart icon.
- Description: Your liked videos.
- Number of videos.
- Total duration.

### Recently Added

- Most recently indexed video thumbnail.
- Clock icon.
- Description: Latest videos.
- Number of videos.
- Total duration.

### Long Videos

- Representative thumbnail.
- Star or duration icon.
- Description: Videos longer than 20 minutes.
- Number of videos.
- Total duration.

The default duration threshold should be configurable.

### My Videos

- Representative thumbnail.
- Grid icon.
- Description: All videos in your library.
- Total video count.
- Total duration.

### New List

- Create-list icon.
- Description: Create your own smart list.
- Chevron action.

## 4.5 Smart-list card sizing

| Property | Value |
|---|---:|
| Card height | 148–160dp |
| Width | Screen width minus 40dp |
| Thumbnail width | 112–120dp |
| Thumbnail height | 116–128dp |
| Card radius | 24dp |
| Card padding | 10dp |
| Text spacing | 6dp |
| Icon container | 42dp |
| Icon size | 21dp |
| Chevron | 24dp |
| Card spacing | 12dp |

Thumbnails should have a 16–20dp radius.

Use image scaling that preserves the original aspect ratio as much as possible.

Do not excessively zoom or crop thumbnails.

The thumbnail should remain visually recognizable.

## 4.6 New List button

Place a prominent New List action after the smart-list collection.

Recommended dimensions:

- Height: 54dp.
- Horizontal margin: 20dp.
- Radius: 28dp.
- Icon: 22dp.
- Label: 16dp semibold.

Use the primary accent gradient.

## 4.7 Smart-list detail page

When a smart list is selected, open its dedicated detail screen.

Structure:

1. Back button.
2. Smart-list title.
3. Description.
4. Sort and search actions.
5. Video count and total duration.
6. Optional selection controls.
7. Video grid or list.

Support:
- Grid view.
- List view.
- Multi-selection.
- Remove from favorites.
- Remove from custom list.
- Play.
- Share.
- Delete from device, with confirmation.

Important: Removing a video from a smart list must not automatically delete the actual file.

## 4.8 Custom smart-list editor

Allow users to create dynamic collections using rules.

Possible conditions:

- Title contains.
- Duration greater than or less than.
- Recently added.
- Favorite status.
- File type.
- Folder location.
- Resolution.
- File size.

Users should be able to combine multiple conditions.

Provide a preview of matching videos before saving.

---

## 5. Physical Folders Screen

The Folders segment displays actual directories containing video files.

It should not be confused with smart lists.

Each folder card should display:

- Folder name.
- Folder icon.
- Number of videos.
- Total storage size.
- Representative thumbnail.
- Optional path information.

### Layout

Use a two-column grid by default on sufficiently wide phones.

For narrow devices, use a single-column list.

Grid card recommendations:

- Minimum width: 150dp.
- Height: 150–180dp.
- Thumbnail area: 100–115dp.
- Radius: 20dp.
- Gap: 12dp.

Include folder-specific sorting, searching, and selection.

---

## 6. Storage Screen

Provide a clear overview of the device's media storage.

Display:

- Total storage.
- Used storage.
- Available storage.
- Video storage.
- Music storage.
- Media file counts.

Use a visual storage distribution component.

Do not pretend to have access to device-wide storage statistics when the platform does not expose them.

Provide clear permission and access explanations.

---

## 7. Music Screen

The Music screen is a music-library interface.

## 7.1 Header

- Deep Player logo.
- Music title.
- Sort button.
- Search button.

## 7.2 Music categories

Use a horizontally scrollable category navigation:

- Songs.
- Playlists.
- Albums.
- Artists.
- Favorites.

### Dimensions

- Segment height: 40dp.
- Icon: 17dp.
- Text: 12–13dp.
- Horizontal padding: 12dp.
- Radius: 22dp.
- Gap: 8dp.

Avoid allowing the tabs to consume too much vertical space.

## 7.3 Search

Search should be visible and easy to access.

Dimensions:

- Height: 48dp.
- Radius: 24dp.
- Horizontal padding: 16dp.
- Search icon: 20dp.

## 7.4 Song rows

Each song row contains:

- Album artwork.
- Song title.
- Artist and duration.
- Favorite button.
- More-actions menu.

### Dimensions

| Element | Size |
|---|---:|
| Row height | 68–76dp |
| Artwork | 52x52dp |
| Artwork radius | 10dp |
| Title | 15dp |
| Metadata | 12dp |
| Favorite icon | 21dp |
| More icon | 20dp |
| Row spacing | 8dp |

Use compact, readable layouts.

Support long-press actions.

## 7.5 Collections

Albums, playlists, and artists should use artwork-driven cards.

Grid recommendations:

- Two columns on compact devices.
- Three columns on wider devices.
- Aspect ratio: 1:1.
- Radius: 18dp.
- Title: 14dp.
- Supporting text: 12dp.

---

## 8. Videos Screen

The Videos screen is the main video library.

It should feel cinematic and visually engaging.

## 8.1 Header

- App logo.
- Videos heading.
- Sort.
- View toggle.
- Search.

## 8.2 Video categories

Suggested filters:

- All.
- Folders.
- Favorites.

Additional filters can appear in a filter sheet.

## 8.3 Video grid

Default: two-column grid.

### Dimensions

- Horizontal padding: 16dp.
- Column gap: 12dp.
- Image aspect ratio: 16:9.
- Card radius: 16dp.
- Metadata spacing: 6dp.

Each card contains:

- Video thumbnail.
- Duration badge.
- Play indicator.
- Video title.
- File or resolution information where appropriate.
- More-actions button.

Preserve image quality.

Never stretch video thumbnails.

## 8.4 Continue Watching

Provide a dedicated Continue Watching section.

Display:
- Last watched video.
- Playback progress.
- Remaining duration.
- Resume action.

---

## 9. Universal Search

Search should work across the entire media library.

Search categories:

- All.
- Artists.
- Albums.
- Playlists.
- Tracks.
- Videos.

Results should be grouped by type.

Each group should include:

- Category icon.
- Category name.
- Result count.
- Relevant results.
- View all action.

Search must support:
- Partial matching.
- Case-insensitive matching.
- Fast local filtering.
- Search history.
- Empty states.
- No-results suggestions.

Search should exclude private vault content.

---

## 10. Full-Screen Music Player

The music player should be immersive.

It opens as a full-screen modal.

## Layout

1. Top controls.
2. Album artwork.
3. Track information.
4. Progress slider.
5. Playback controls.
6. Queue / Up Next.

## Dimensions

### Artwork

- Width: 80–88% of available screen width.
- Maximum width: 360dp.
- Aspect ratio: 1:1.
- Radius: 26dp.

Do not upscale low-quality artwork beyond what is visually acceptable.

### Track information

- Title: 24dp.
- Artist: 15dp.
- Horizontal padding: 28dp.

### Progress

- Slider height: 32dp.
- Track thickness: 4dp.
- Thumb: 12dp.
- Time labels: 12dp.

### Playback controls

- Previous: 28dp.
- Next: 28dp.
- Shuffle: 22dp.
- Repeat: 22dp.
- Main play/pause: 64dp.

The main control should use the primary gradient.

## Queue

Display:
- Current song.
- Upcoming songs.
- Artwork.
- Artist.
- Reordering controls.

Support swipe gestures where appropriate.

---

## 11. Full-Screen Video Player

The video player should prioritize the video itself.

Use immersive full-screen playback.

Controls:

- Play/pause.
- Seek forward/backward.
- Timeline.
- Duration.
- Volume.
- Brightness.
- Aspect ratio.
- Playback speed.
- Subtitles.
- Audio tracks.
- Picture-in-picture.
- Lock controls.
- More options.

Controls should fade after inactivity and reappear on tap.

Do not make gestures conflict with system navigation.

Subtitles must support:
- Enable/disable.
- External subtitle selection.
- Subtitle synchronization where supported.
- Font size.
- Position.
- Appearance.

---

## 12. Compact Now Playing

A compact now-playing component may appear across library screens when music is playing.

### Dimensions

- Height: 64dp.
- Horizontal margin: 12dp.
- Radius: 18dp.
- Artwork: 44x44dp.
- Title: 13dp.
- Artist: 11dp.
- Play/pause: 28dp.

It should sit above the floating navigation.

It must not overlap important screen content.

Tapping it opens the full-screen player.

---

## 13. Sorting and Bottom Sheets

All sorting interfaces should use one reusable bottom-sheet component.

## Sheet design

- Top radius: 28dp.
- Background: #17172B.
- Horizontal padding: 20dp.
- Handle: 40x4dp.
- Header: 20dp semibold.
- Backdrop: black with approximately 55% opacity.

Use native-feeling sheet animations.

## Music sorting

Options:

- Title.
- Duration.
- Artist.
- Size.
- Album.
- Age.

Remember sorting separately for Songs, Playlists, Albums, Artists, and Favorites where applicable.

## Video sorting

Options:

- Title.
- Duration.
- Size.
- Recently added.
- Date modified.
- Resolution.
- Folder.

## Folder sorting

Options:

- Name.
- Recently added.
- Type.
- Number of videos.
- Size.

Show a successively consistent selected state with a green check.

Sorting should never unexpectedly reset when navigating between sections.

---

## 14. Settings Screen

The landing screen uses a cinematic, card-free layout. Category sub-screens keep the card/registry-driven controls below it.

## Landing layout

1. Full-bleed wallpaper canvas with a dark scrim (the user's configured wallpaper; the themed gradient is the fallback).
2. Circular back control on the full landing, account icon on the settings tab.
3. Oversized 32dp bold "Settings" heading.
4. Borderless full-width rows, one per category.
5. Search and reset actions in the header.

Populate the list from the settings registry. Borrow only the layout pattern from references — never their labels, offers or artwork.

### Landing rows

Each row contains:

- Leading icon inside a 44dp outlined circle.
- Bold primary title.
- Short trailing value showing one live setting, never a long description.
- Chevron.

Dimensions:

- Minimum row height: 68dp.
- Icon ring: 44dp, 1dp border at 28% foreground alpha.
- Icon: 24dp, line style.
- Title: 16dp semibold.
- Trailing value: 12dp, muted, single line, capped at 45% of row width.
- Row gap: 8dp.
- Top padding below the status bar: 48dp.

### Settings categories

1. Playback.
2. Audio.
3. Video.
4. Folders & Organization.
5. Appearance.
6. Storage & Backup.
7. Privacy & Security.
8. Notifications.
9. Accessibility.
10. Advanced.
11. About.

## Settings search

Include a settings search field.

It should find individual settings and navigate directly to their corresponding screen.

---

## 15. Privacy Vault

The Private Vault provides a private browsing area for selected media folders.

## Entry screen

- Back button.
- Private Vault heading.
- Settings action.
- Security illustration.
- Authentication prompt.

Use device biometric authentication where available, with operating-system passcode fallback where supported.

## Vault contents

After successful authentication:

- Display hidden folders.
- Display hidden videos and tracks.
- Support search.
- Support playback.
- Support folder organization.
- Support restoring items.

Vault content must be excluded from:

- Ordinary folder browsing.
- Music and video libraries.
- Global search.
- Smart lists.
- Ordinary media counts.

Important security distinction:

Hiding folders from Deep Player does not encrypt or physically hide files from the operating system or other applications.

Never present the vault as an encrypted storage solution unless actual encryption is implemented.

On unsupported platforms, show a clear explanation rather than a broken interface.

---

## 16. Empty, Loading and Error States

Every screen must have carefully designed states.

## Empty state

Example:

"No videos yet"

"Add media to your library to start watching."

Provide an appropriate action.

## Loading state

Use skeleton placeholders for:

- Video cards.
- Song rows.
- Album artwork.
- Folder cards.

Avoid excessive spinning indicators.

## Error state

Display:

- Short explanation.
- Relevant recovery action.
- Retry button where appropriate.

Never show raw technical exceptions to ordinary users.

## Permission state

Explain why access is needed.

Provide an appropriate action to grant permission.

Do not silently fail when permissions are denied.

---

## 17. Motion and Interaction Design

Animations should enhance feedback without slowing navigation.

Recommended animation timings:

| Interaction | Duration |
|---|---:|
| Button press | 100–140ms |
| Tab transition | 180–220ms |
| Card selection | 150ms |
| Bottom sheet | 250–320ms |
| Player opening | 280–350ms |
| Modal dismissal | 220–280ms |
| Fade transition | 180ms |

Use subtle spring animations for selected navigation items.

Avoid excessive bounce effects.

Support reduced-motion accessibility preferences.

---

## 18. Responsive Design

The application must adapt to different phone sizes.

### Compact phones

- Screen padding: 16dp.
- Two-column video grid when thumbnails remain usable.
- Compact top bars.
- Smaller artwork.
- Horizontal category scrolling.

### Standard phones

- Screen padding: 20dp.
- Two-column video grid.
- Full card layouts.
- Standard navigation.

### Large phones

- Screen padding: 24dp.
- Larger artwork.
- Wider cards.
- More breathing room.

### Tablets

- Screen padding: 28–32dp.
- Two- or three-column video layouts.
- Wider collection cards.
- Constrain content width to approximately 900dp.
- Avoid stretching media cards across the entire display.

All dimensions should be expressed in React Native logical units (dp), not physical pixels.

---

## 19. Accessibility

Accessibility is mandatory.

Requirements:

- Accessible labels for icon buttons.
- Minimum touch targets of 44x44dp.
- Prefer 48x48dp.
- Sufficient contrast.
- Screen-reader-friendly navigation.
- Announced selected states.
- Proper heading hierarchy.
- Large text support.
- Reduced motion support.
- Clear focus states.
- Do not communicate important states through color alone.

Test with Android TalkBack and iOS VoiceOver.

---

## 20. React Native + Expo Implementation

## Recommended architecture

Separate the application into reusable components.

### Shared components

- TopBar
- FloatingTabBar
- GlassCard
- IconButton
- SearchBar
- SegmentedControl
- SmartListCard
- VideoCard
- SongRow
- AlbumCard
- MiniPlayer
- MusicPlayer
- VideoPlayer
- BottomSheet
- SortSheet
- FilterSheet
- EmptyState
- LoadingSkeleton
- PermissionPrompt

### Suggested directory structure

    src/
      app/
        (tabs)/
          folders/
          music/
          videos/
          settings/
        player/
        vault/
        search/

      components/
        navigation/
        cards/
        media/
        sheets/
        inputs/
        common/

      features/
        folders/
        smart-lists/
        music/
        videos/
        playback/
        search/
        vault/
        settings/

      hooks/
      services/
      stores/
      constants/
      theme/
      utils/
      types/

## Styling

Use NativeWind for component styling.

Centralize:
- Colors.
- Typography.
- Spacing.
- Radius.
- Shadows.
- Gradients.
- Component dimensions.

Use reusable style patterns rather than repeating long class strings.

Use native platform capabilities where appropriate.

## Performance

- Use FlatList or FlashList for large media libraries.
- Avoid rendering every media file simultaneously.
- Use optimized thumbnail loading.
- Cache artwork and thumbnails.
- Avoid unnecessary component re-renders.
- Use stable keys.
- Use virtualization.
- Avoid excessive blur effects.
- Avoid large transparent overlays.
- Profile animations on real devices.

Glassmorphism should be implemented selectively. Prefer opaque dark surfaces with subtle transparency when blur becomes expensive.

---

## 21. Design Consistency Rules

The following rules apply throughout the application.

1. Never introduce an unrelated accent color.
2. Never use inconsistent card radii.
3. Never use random icon styles.
4. Never make screen headings unnecessarily large.
5. Never allow cards to become excessively crowded.
6. Never crop media artwork aggressively.
7. Never allow bottom navigation to cover content.
8. Never create multiple unrelated sorting-sheet designs.
9. Never use icon-only controls without accessible labels.
10. Never sacrifice performance for visual effects.
11. Never use gradients on every component.
12. Never mix light and dark component styles.
13. Keep primary actions visually consistent.
14. Keep metadata secondary to media titles.
15. Ensure empty and error states follow the same design language.

---

## 22. Final Visual Quality Checklist

Before considering the interface complete, verify:

- [ ] Every primary screen uses the same design system.
- [ ] Top bars have consistent sizing.
- [ ] Floating navigation works across all tabs.
- [ ] Smart lists are visually distinct from physical folders.
- [ ] Video thumbnails preserve their aspect ratio.
- [ ] Music artwork is not stretched.
- [ ] Cards have consistent radii.
- [ ] Sorting uses one reusable sheet.
- [ ] Search is accessible throughout the application.
- [ ] The mini-player does not overlap navigation.
- [ ] Player controls are easy to reach.
- [ ] Settings are logically organized.
- [ ] Vault coverage is excluded from ordinary library queries.
- [ ] Permission states are handled correctly.
- [ ] Loading and empty states are implemented.
- [ ] Touch targets meet accessibility requirements.
- [ ] Animations remain smooth on mid-range devices.
- [ ] UI adapts to compact and large screens.
- [ ] No unnecessary visual clutter exists.

---

## 23. Final Design Direction

Deep Player should feel like a premium entertainment product, not a generic file browser.

The defining characteristics are:

- Deep cinematic backgrounds.
- Electric violet and indigo identity.
- Subtle glass navigation.
- Beautiful media artwork.
- Minimal icon-driven controls.
- Consistent rounded surfaces.
- Intelligent video organization.
- Immersive playback experiences.
- Excellent responsiveness and accessibility.

**The most important principle: The interface exists to make the user's media collection beautiful, accessible, and effortless to enjoy.**

Build the design system first, then implement screens using shared components. Do not independently style each screen.
