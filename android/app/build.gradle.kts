plugins {
    id("com.android.application")
}

// Where /api/tts and /api/brain live. The app's own pages are bundled in the APK and served
// under this origin, so the API calls stay same-origin. Override: ./gradlew assembleDebug -PbasBoloOrigin=https://...
val webOrigin = (findProperty("basBoloOrigin") as String?) ?: "https://bas-bolo-app.vercel.app"

android {
    namespace = "app.basbolo"
    compileSdk = 36

    defaultConfig {
        applicationId = "app.basbolo"
        minSdk = 24
        targetSdk = 36
        versionCode = 6
        versionName = "1.3.2"
        buildConfigField("String", "WEB_ORIGIN", "\"$webOrigin\"")
    }

    // Release key for the APK we share (WhatsApp / Drive). Kept OUTSIDE the repo, in ~/.gradle/gradle.properties:
    // BASBOLO_STORE_FILE, BASBOLO_STORE_PASSWORD, BASBOLO_KEY_ALIAS, BASBOLO_KEY_PASSWORD. Without them the
    // release build falls back to the debug key (installs, but cannot update a release-key install).
    val ksFile = findProperty("BASBOLO_STORE_FILE") as String?
    signingConfigs {
        if (ksFile != null) create("release") {
            storeFile = file(ksFile)
            storePassword = findProperty("BASBOLO_STORE_PASSWORD") as String?
            keyAlias = findProperty("BASBOLO_KEY_ALIAS") as String?
            keyPassword = findProperty("BASBOLO_KEY_PASSWORD") as String?
            // (with minSdk 24 the build drops v1 by itself: Android 7+ checks v2/v3)
            enableV1Signing = true
            enableV2Signing = true
            enableV3Signing = true
        }
    }
    buildTypes {
        // Same key for the USB / Android Studio build as for the shared APK: otherwise a phone that has one
        // refuses the other ("App not installed", signatures do not match).
        getByName("debug") {
            signingConfigs.findByName("release")?.let { signingConfig = it }
        }
        getByName("release") {
            isMinifyEnabled = false // the page talks to Java through @JavascriptInterface names: keep them as they are
            signingConfig = signingConfigs.findByName("release") ?: signingConfigs.getByName("debug")
        }
    }

    // Two editions from the same code, same package and key (one can replace the other):
    //  full: with the accessibility service (the haldi ring inside Blinkit / Zepto / WhatsApp / Maps).
    //  lite: without it. Play Protect automatically BLOCKS installing an app that declares an accessibility service
    //        when the APK comes from WhatsApp, a browser or a file manager (developers.google.com/android/play-protect/
    //        warning-dev-guidance, "App blocked to protect your device"; active in select markets). The phone then says
    //        "App not installed". The lite APK is the one to send on WhatsApp; it never asks for the ring permission
    //        and falls back to the demo shops / spoken steps.
    flavorDimensions += "edition"
    productFlavors {
        create("full") {
            dimension = "edition"
            buildConfigField("boolean", "HAS_GUIDE", "true")
        }
        create("lite") {
            dimension = "edition"
            versionNameSuffix = "-lite"
            buildConfigField("boolean", "HAS_GUIDE", "false")
        }
    }

    buildFeatures {
        buildConfig = true
    }

    // The web app (../../app) is the UI. It is packaged as-is, without the server-side files and without site/ (the website).
    sourceSets {
        getByName("main") {
            assets.srcDir("../../app")
        }
    }
    androidResources {
        ignoreAssetsPattern = "!.svn:!.git:!.ds_store:!*.scc:.*:<dir>_*:!CVS:!thumbs.db:!picasa.ini:!*~:<dir>api:<dir>site:!vercel.json:!requirements.txt"
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}
