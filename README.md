# YouTube Focus Schedule

![overview](assets/image-1.png)

A Chrome extension designed to help you stay productive by blocking distracting YouTube features and recommendations during your scheduled focus hours.

## Features

Customize your YouTube experience by toggling various features on or off to minimize distractions:

- **Hide Home Page**: Remove the video feed from the main page.
- **Hide Shorts**: Disable YouTube Shorts entirely.
- **Hide Comments**: Remove the comment section on videos.
- **Hide Recommended Videos**: Remove the sidebar recommendations.
- **Hide Thumbnails**: Completely hide video thumbnails.
- **Blur Thumbnails**: Apply a blur effect to thumbnails.
- **Hide Subscriptions**: Hide the subscriptions feed and links.
- **Hide Explore**: Remove Explore and Trending tabs.
- **Hide Top Bar**: Hide the YouTube header/search bar.
- **Disable End Cards**: Remove video overlay suggestions at the end of a video.
- **Black & White Mode**: Make the entire site grayscale to reduce visual appeal.
- **Disable Autoplay**: Automatically turn off the 'Up Next' autoplay feature.

## Scheduling

You can set up custom focus schedules for different days to automatically apply your configured features:
- **Weekdays**: Custom time blocks for Monday to Friday.
- **Weekends**: Custom time blocks for Saturday and Sunday.
- **HK Public Holidays**: Custom time blocks for Hong Kong Public Holidays.

## Anti-Impulse Verification

To prevent impulsive changes to your focus schedules, the extension features a built-in security lock. If you attempt to reduce restrictions (e.g., toggling features off or reducing scheduled time blocks), you will be required to type a randomly generated 300-character string accurately before the new settings can be saved. This acts as a friction point to ensure you genuinely want to modify your focus parameters.

![anti-impluse](assets/image.png)

## Installation

1. Clone or download this repository.
2. Open Google Chrome and go to `chrome://extensions/`.
3. Enable **Developer mode** in the top right corner.
4. Click on **Load unpacked** in the top left corner.
5. Select the folder containing the extension files.

## Usage

1. Click on the extension icon in your Chrome toolbar.
2. Configure your blocked features by toggling them on or off.
3. Set your focus schedules for weekdays, weekends, and holidays.
4. Click **Save Settings** to apply your changes.
