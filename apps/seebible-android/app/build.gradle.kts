import org.gradle.api.GradleException
import java.util.Properties

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

val localKeystoreProps = rootProject.file("keystore.properties")
val vaultKeystoreDir = File(System.getProperty("user.home"), "Desktop/APP/00/projects/圣经世界/apps/seebible-android")
val vaultKeystoreProps = File(vaultKeystoreDir, "keystore.properties")
val uploadKeystoreProps = if (localKeystoreProps.exists()) localKeystoreProps else vaultKeystoreProps

android {
    namespace = "me.askbible.seebible"
    compileSdk = 36

    defaultConfig {
        applicationId = "me.askbible.seebible"
        minSdk = 26
        targetSdk = 36
        versionCode = 3
        versionName = "1.2.0"
    }

    signingConfigs {
        if (uploadKeystoreProps.exists()) {
            create("upload") {
                val props = Properties().apply { uploadKeystoreProps.inputStream().use { load(it) } }
                val storeName = props.getProperty("MYAPP_UPLOAD_STORE_FILE") ?: "upload.keystore"
                val localStore = rootProject.file(storeName)
                val localAppStore = rootProject.file("app/$storeName")
                storeFile = when {
                    localStore.exists() -> localStore
                    localAppStore.exists() -> localAppStore
                    else -> File(vaultKeystoreDir, "app/$storeName")
                }
                storePassword = props.getProperty("MYAPP_UPLOAD_STORE_PASSWORD")
                keyAlias = props.getProperty("MYAPP_UPLOAD_KEY_ALIAS")
                keyPassword = props.getProperty("MYAPP_UPLOAD_KEY_PASSWORD")
            }
        }
    }

    buildTypes {
        debug {
            isMinifyEnabled = false
        }
        release {
            val uploadConfig = signingConfigs.findByName("upload")
            val hasValidUpload = uploadConfig != null && uploadConfig.storeFile?.exists() == true
            val isReleaseTask = gradle.startParameter.taskNames.any {
                it.contains("Release", ignoreCase = true)
            }
            if (isReleaseTask && !hasValidUpload) {
                throw GradleException("Release 构建必须提供有效的 upload 正式签名凭据，禁止静默回退 debug 密钥")
            }
            signingConfig = if (hasValidUpload) uploadConfig else null
            isMinifyEnabled = false
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro",
            )
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }

    buildFeatures {
        buildConfig = true
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.15.0")
    implementation("androidx.appcompat:appcompat:1.7.0")
    implementation("androidx.activity:activity-ktx:1.9.3")
    implementation("androidx.webkit:webkit:1.12.1")
    implementation("androidx.media:media:1.7.0")
    testImplementation("junit:junit:4.13.2")
    testImplementation("org.json:json:20240303")
}
