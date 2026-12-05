allprojects {
    repositories {
        google()
        mavenCentral()
    }
}

// Build en NTFS (C:) para evitar fallos de caché Kotlin en el volumen FAT32 del proyecto.
val newBuildDir: Directory =
    layout.dir(provider { java.io.File("C:/Users/delar/AppData/Local/Temp/vigia-android-build") }).get()
rootProject.layout.buildDirectory.value(newBuildDir)

subprojects {
    val newSubprojectBuildDir: Directory = newBuildDir.dir(project.name)
    project.layout.buildDirectory.value(newSubprojectBuildDir)
}
subprojects {
    project.evaluationDependsOn(":app")
}

tasks.register<Delete>("clean") {
    delete(rootProject.layout.buildDirectory)
}
