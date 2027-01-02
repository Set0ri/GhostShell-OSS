plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.plugin.compose")
    id("io.github.takahirom.roborazzi")
}

// Unit tests load the host's JNI library. APKs always use cargo-ndk's Android builds.
val repo = rootProject.file("../..")
val rustDir = repo.resolve("engine")
val hostJni = rustDir.resolve("target/debug/" + System.mapLibraryName("ghostnshell_ffi"))
val buildHostJni = tasks.register<Exec>("buildHostJni") {
    workingDir(rustDir)
    commandLine("cargo", "build", "--locked", "--lib", "-p", "ghostnshell-ffi", "--target-dir", "target")
}

android {
    namespace = "com.ghostnshell"
    compileSdk { version = release(36) { minorApiLevel = 1 } }

    defaultConfig {
        applicationId = "com.ghostnshell"
        minSdk = 26
        targetSdk = 36
        versionCode = 212
        versionName = "2.0.12"

        testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"

        ndk {
            abiFilters += listOf("arm64-v8a", "x86_64")
        }
    }

    buildTypes {
        release {
            isCrunchPngs = false
            isMinifyEnabled = false
        }
        debug {
            isCrunchPngs = false
        }
    }

    buildFeatures {
        compose = true
        buildConfig = true
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    val mergedAssetsDir = layout.buildDirectory.dir("intermediates/shell_assets").get().asFile
    val restoreGrowth = tasks.register<Exec>("restoreGrowth") {
        workingDir(repo)
        val python = if (System.getProperty("os.name").startsWith("Windows")) "python" else "python3"
        commandLine(python, "tools/catalog/restore_growth.py")
    }
    val prepareStarters = tasks.register<Exec>("prepareStarters") {
        workingDir(repo)
        val python = if (System.getProperty("os.name").startsWith("Windows")) "python" else "python3"
        commandLine(python, "tools/release/prepare_starters.py")
    }
    val rideAssets = layout.buildDirectory.dir("generated/rideAssets")
    val prepareRides = tasks.register<Exec>("prepareRides") {
        workingDir(repo)
        val python = if (System.getProperty("os.name").startsWith("Windows")) "python" else "python3"
        val renderer = repo.resolve("apps/desktop/renderer")
        inputs.files(repo.resolve("tools/catalog/android_rides.py"), renderer.resolve("js/physics/air_ride.js"),
            repo.resolve("shared/mobile/prints/index.json"), repo.resolve("shared/mobile/prints/community.json"))
        inputs.dir(renderer.resolve("assets/rides"))
        outputs.dir(rideAssets)
        commandLine(python, "tools/catalog/android_rides.py", rideAssets.get().asFile.absolutePath)
    }
    val prepareShellAssets = tasks.register<Sync>("prepareShellAssets") {
        dependsOn(prepareRides)
        from(rideAssets)
        dependsOn(prepareStarters)
        dependsOn(restoreGrowth)
        into(mergedAssetsDir)
        from(repo.resolve("shared/shelldex")) { into("shelldex") }
        from(repo.resolve("shared/scenes")) {
            include("egg_art.js", "shell_light.js", "shelldex_hatch.js")
        }
        from(repo.resolve("shared/behavior")) { into("behavior") }
        from(repo.resolve("assets")) {
            include("characters/**", "recipes/**", "cards/**", "textures/**", "brand/**", "PROVENANCE.json")
            duplicatesStrategy = DuplicatesStrategy.EXCLUDE
        }
        val prints = repo.resolve("shared/mobile/prints/index.json")
        val catalog = groovy.json.JsonSlurper().parse(prints) as Map<*, *>
        val community = repo.resolve("shared/mobile/prints/community.json")
        val gallery = groovy.json.JsonSlurper().parse(community) as Map<*, *>
        from(listOf(prints, community)) { into("still-worlds") }
        from(repo.resolve("shared/scenes/still-worlds")) {
            into("still-worlds")
            include((catalog.values + gallery.values).map { (it as Map<*, *>)["art"].toString() + ".webp" })
        }
        from("src/main/assets") {
            duplicatesStrategy = DuplicatesStrategy.EXCLUDE
        }
    }

    val generatedJniDir = layout.buildDirectory.dir("generated/jniLibs").get().asFile

    sourceSets {
        getByName("main") {
            jniLibs.srcDirs("src/main/jniLibs", generatedJniDir)
            assets.setSrcDirs(listOf(mergedAssetsDir))
        }
    }

    tasks.withType<com.android.build.gradle.tasks.MergeSourceSetFolders>().configureEach {
        dependsOn(prepareShellAssets)
    }

    tasks.matching { it.name.contains("lint", ignoreCase = true) }.configureEach {
        dependsOn(prepareShellAssets)
    }

    tasks.withType<Test>().configureEach {
        dependsOn(prepareShellAssets, buildHostJni)
        inputs.file(hostJni)
        systemProperty("ghostshell.jni", hostJni.absolutePath)
    }

    testOptions {
        unitTests {
            isIncludeAndroidResources = true
            isReturnDefaultValues = true
            all {
                it.maxHeapSize = "2048m"
                it.testLogging {
                    events("passed", "skipped", "failed")
                }
            }
        }
    }

    lint {
        abortOnError = true
        checkReleaseBuilds = false
    }
}

val buildRustJni = tasks.register<Exec>("buildRustJni") {
    val generatedJniPath = layout.buildDirectory.dir("generated/jniLibs").get().asFile.absolutePath
    workingDir(rustDir)
    // A successful build must always include the same runtime for both supported ABIs.
    commandLine("cargo", "ndk", "--platform", "26", "-t", "arm64-v8a", "-t", "x86_64",
        "-o", generatedJniPath, "build", "--locked", "--lib", "--package", "ghostnshell-ffi", "--release")
}

tasks.named("preBuild").configure {
    dependsOn(buildRustJni)
}

dependencies {
    val composeBom = platform("androidx.compose:compose-bom:2024.09.00")
    implementation(composeBom)
    implementation("androidx.core:core-ktx:1.18.0")
    implementation("androidx.activity:activity-compose:1.10.1")
    implementation("androidx.lifecycle:lifecycle-runtime-ktx:2.8.7")
    implementation("androidx.lifecycle:lifecycle-viewmodel-compose:2.8.7")
    implementation("androidx.lifecycle:lifecycle-runtime-compose:2.8.7")
    implementation("androidx.compose.ui:ui")
    implementation("androidx.compose.ui:ui-graphics")
    implementation("androidx.compose.ui:ui-tooling-preview")
    implementation("androidx.compose.material3:material3")
    implementation("androidx.compose.material:material-icons-core")
    implementation("androidx.compose.material:material-icons-extended")
    debugImplementation("androidx.compose.ui:ui-test-manifest")

    testImplementation("junit:junit:4.13.2")
    testImplementation("androidx.test:core:1.6.1")
    testImplementation("androidx.test.ext:junit:1.3.0")
    testImplementation("org.robolectric:robolectric:4.16.1")
    testImplementation(composeBom)
    testImplementation("androidx.compose.ui:ui-test-junit4")
    testImplementation("io.github.takahirom.roborazzi:roborazzi:1.59.0")
    testImplementation("io.github.takahirom.roborazzi:roborazzi-compose:1.59.0")
    testImplementation("io.github.takahirom.roborazzi:roborazzi-junit-rule:1.59.0")
}
