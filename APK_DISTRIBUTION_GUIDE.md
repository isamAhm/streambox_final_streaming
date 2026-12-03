# StreamBox APK Distribution Guide

## 📱 APK Location

Your APK file is ready for distribution and located at:

**Primary Location (for distribution):**
```
/releases/Streambox-v1.0-debug.apk
```

**Build Location (original):**
```
/android/app/build/outputs/apk/debug/app-debug.apk
```

**File Size:** 4.2 MB  
**Version:** 1.0 (Debug Build)  
**Build Date:** October 21, 2026

---

## ✨ What's Included in This APK

### Features:
- ✅ Custom Streambox branding icon
- ✅ Screen rotation enabled for fullscreen videos
- ✅ Guest mode support
- ✅ Ad blocking for video content
- ✅ Full access to movies, series, anime, live TV, and sports
- ✅ Watchlist functionality
- ✅ Continue watching feature
- ✅ Cinema Room (watch together feature)
- ✅ Search functionality
- ✅ User authentication via Clerk

### Mobile Improvements (pending server deployment):
- Mobile-optimized Billboard layout
- Fixed search bar positioning
- Better touch targets for mobile

---

## 📤 Distribution Methods

### Method 1: Direct File Sharing (Easiest)

**Step 1:** Navigate to the releases folder:
```bash
cd "/media/isam-ahmed/Local Disk/linux/my_project/streambox_final_streaming/releases"
```

**Step 2:** Share the APK file directly:
- Email: Attach `Streambox-v1.0-debug.apk` to email
- USB Transfer: Copy to USB drive
- Cloud Storage: Upload to Google Drive, Dropbox, etc.
- Messaging Apps: Send via WhatsApp, Telegram, etc.

**Recipients need to:**
1. Enable "Install from Unknown Sources" on Android
2. Download/receive the APK file
3. Tap the APK file to install
4. Grant necessary permissions

---

### Method 2: Cloud Storage (Recommended for Multiple Users)

#### Google Drive:
```bash
# Upload to Google Drive manually or use gdrive CLI
# Then share the link with recipients
```

**Steps:**
1. Upload `Streambox-v1.0-debug.apk` to Google Drive
2. Right-click → Share → Get Link
3. Set permissions to "Anyone with the link can view"
4. Share the link with users

**Installation for users:**
1. Open link in Android browser
2. Click Download
3. Once downloaded, tap notification or find in Downloads
4. Tap to install

#### Dropbox:
```bash
# Similar to Google Drive
# Upload file and generate share link
```

#### Firebase App Distribution (Professional):
Best for beta testing with multiple users - tracks installs and provides analytics.

---

### Method 3: Local Server/Website

If you have a web server, you can host the APK:

```bash
# Copy APK to your web server public directory
cp releases/Streambox-v1.0-debug.apk /path/to/webserver/public/downloads/

# Then users can download via:
# https://yourserver.com/downloads/Streambox-v1.0-debug.apk
```

**Create a download page:**
```html
<!DOCTYPE html>
<html>
<head>
    <title>Download StreamBox</title>
</head>
<body>
    <h1>Download StreamBox APK</h1>
    <p>Version: 1.0 (Debug)</p>
    <p>Size: 4.2 MB</p>
    <a href="Streambox-v1.0-debug.apk" download>
        <button>Download APK</button>
    </a>
    <h2>Installation Instructions:</h2>
    <ol>
        <li>Enable "Install from Unknown Sources" in Android Settings</li>
        <li>Download the APK file</li>
        <li>Tap the downloaded file to install</li>
        <li>Grant necessary permissions when prompted</li>
    </ol>
</body>
</html>
```

---

## 🔒 Important Notes

### Debug vs Release Build

**Current Build Type:** Debug (Development)

**Debug Build:**
- ✅ Easy to distribute (no signing required)
- ✅ Faster to build
- ❌ Larger file size
- ❌ Not optimized for performance
- ❌ Cannot be published to Google Play Store

**For Production/Play Store, you need a Release Build with:**
- App signing key
- ProGuard optimization
- Release configuration

---

## 🚀 Creating a Release Build (For Play Store)

When you're ready to publish to Google Play Store:

### Step 1: Generate Signing Key
```bash
keytool -genkey -v -keystore streambox-release-key.keystore \
  -alias streambox -keyalg RSA -keysize 2048 -validity 10000
```

### Step 2: Configure Gradle Signing
Create `android/key.properties`:
```properties
storePassword=YOUR_KEYSTORE_PASSWORD
keyPassword=YOUR_KEY_PASSWORD
keyAlias=streambox
storeFile=../streambox-release-key.keystore
```

### Step 3: Update `android/app/build.gradle`
```gradle
android {
    signingConfigs {
        release {
            storeFile file(keystoreProperties['storeFile'])
            storePassword keystoreProperties['storePassword']
            keyAlias keystoreProperties['keyAlias']
            keyPassword keystoreProperties['keyPassword']
        }
    }
    buildTypes {
        release {
            signingConfig signingConfigs.release
            minifyEnabled true
            proguardFiles getDefaultProguardFile('proguard-android-optimize.txt'), 'proguard-rules.pro'
        }
    }
}
```

### Step 4: Build Release APK
```bash
cd android
./gradlew assembleRelease
```

**Output:** `android/app/build/outputs/apk/release/app-release.apk`

---

## 📊 Distribution Tracking (Optional)

### Firebase App Distribution
Professional solution for beta testing:

1. **Setup:**
```bash
npm install -g firebase-tools
firebase init
```

2. **Upload APK:**
```bash
firebase appdistribution:distribute releases/Streambox-v1.0-debug.apk \
  --app YOUR_FIREBASE_APP_ID \
  --groups "beta-testers"
```

3. **Benefits:**
- Automatic updates notification
- Install tracking and analytics
- Crash reporting
- Feedback collection

---

## 📋 User Installation Instructions

Share these instructions with your users:

### For Android Users:

**Step 1: Enable Unknown Sources**
1. Open Android Settings
2. Go to Security or Apps & notifications
3. Enable "Install unknown apps" or "Unknown sources"
4. Select your browser/file manager
5. Allow installation from this source

**Step 2: Download APK**
- Download the APK file from the link provided
- Or transfer via USB/Bluetooth

**Step 3: Install**
1. Open Downloads folder or tap the download notification
2. Tap on `Streambox-v1.0-debug.apk`
3. Tap "Install"
4. Wait for installation to complete
5. Tap "Open" or find StreamBox in your app drawer

**Step 4: Grant Permissions**
When you first open the app:
- Allow necessary permissions (Storage, Camera if needed)
- Log in or continue as guest

---

## 🛡️ Security Considerations

### For Debug Builds:
- ⚠️ Anyone can install and decompile
- ⚠️ No Play Protect verification
- ⚠️ Users will see "Unknown developer" warning

### Recommendations:
1. **Distribute only to trusted users** for debug builds
2. **Use Release builds** for wider distribution
3. **Consider Firebase App Distribution** for controlled beta testing
4. **Eventually publish to Play Store** for wider reach and trust

---

## 📱 Testing Checklist Before Distribution

Before sharing with users, verify:

- [ ] APK installs without errors
- [ ] App launches successfully
- [ ] Custom icon is visible
- [ ] Screen rotation works in videos
- [ ] Search functionality works
- [ ] Video playback works
- [ ] Guest mode functions properly
- [ ] Authentication works (Clerk)
- [ ] No crashes on common actions

---

## 🔄 Version Management

### Current Version:
- **Name:** Streambox v1.0
- **Code:** 1 (from build.gradle)
- **Type:** Debug
- **Date:** October 21, 2026

### For Future Versions:
Update version in `android/app/build.gradle`:
```gradle
android {
    defaultConfig {
        versionCode 2
        versionName "1.1"
    }
}
```

Then rebuild and rename:
```bash
cd android && ./gradlew assembleDebug
cp app/build/outputs/apk/debug/app-debug.apk ../../releases/Streambox-v1.1-debug.apk
```

---

## 🎯 Quick Start: Share APK Now

**Fastest method to share right now:**

1. **Copy APK to Desktop:**
```bash
cp "/media/isam-ahmed/Local Disk/linux/my_project/streambox_final_streaming/releases/Streambox-v1.0-debug.apk" ~/Desktop/
```

2. **Upload to Google Drive** (via web browser)
   - Go to drive.google.com
   - Upload `Streambox-v1.0-debug.apk` from Desktop
   - Share link with recipients

3. **Or send via Email:**
   - Compose email
   - Attach `Streambox-v1.0-debug.apk` from Desktop
   - Send to recipients

4. **Recipients receive file:**
   - Download on Android device
   - Enable "Unknown Sources" if prompted
   - Tap APK to install
   - Open app and enjoy!

---

## 📞 Support

If users encounter issues:

**Common Problems:**
1. **"App not installed"** → Enable Unknown Sources
2. **"Parse error"** → Re-download APK (file may be corrupted)
3. **App crashes** → Check Android version (minimum required: 5.0+)
4. **Videos don't play** → Check internet connection and server status

**For Developer:**
- Check `adb logcat` for crash logs
- Verify server `https://streamboxx.duckdns.org` is accessible
- Monitor Clerk authentication status

---

## 🎉 Summary

✅ **APK Location:** `/releases/Streambox-v1.0-debug.apk`  
✅ **File Size:** 4.2 MB  
✅ **Ready to Share:** Yes  
✅ **Distribution Method:** Your choice (direct, cloud, server)  
✅ **Next Step:** Share with users and gather feedback!

**Pro Tip:** For professional distribution, consider:
1. Building a release APK with signing
2. Setting up Firebase App Distribution
3. Eventually publishing to Google Play Store
