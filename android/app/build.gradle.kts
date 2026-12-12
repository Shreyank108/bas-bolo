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
        versionCode = 1
        versionName = "1.0"
        buildConfigField("String", "WEB_ORIGIN", "\"$webOrigin\"")
    }

    buildFeatures {
        buildConfig = true
    }

    // The web app (../../app) is the UI. It is packaged as-is, without the server-side files.
    sourceSets {
        getByName("main") {
            assets.srcDir("../../app")
        }
    }
    androidResources {
        ignoreAssetsPattern = "!.svn:!.git:!.ds_store:!*.scc:.*:<dir>_*:!CVS:!thumbs.db:!picasa.ini:!*~:<dir>api:!vercel.json:!requirements.txt"
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}
