import 'dotenv/config';

export default {
  expo: {
    name: "AviprodApp",
    slug: "AviprodApp",
    owner: "avipr",
    version: "1.1.11",
    orientation: "portrait", // Version 1.1.5
    icon: "./assets/images/icon-prod.png",
    scheme: "aviprodapp",
    userInterfaceStyle: "light",
    splash: {
      image: "./assets/images/icon-prod.png",
      resizeMode: "contain",
      backgroundColor: "#1A535C"
    },
    assetBundlePatterns: ["**/*"],
    ios: {
      supportsTablet: true,
      bundleIdentifier: "com.aviprodapp.app",
      infoPlist: {
        NSCameraUsageDescription: "Cette application a besoin d'accéder à votre caméra pour prendre des photos des volailles lors de l'analyse de santé IA.",
        NSPhotoLibraryUsageDescription: "Cette application a besoin d'accéder à votre galerie pour sélectionner des photos des volailles lors de l'analyse de santé IA.",
        NSPhotoLibraryAddUsageDescription: "Cette application a besoin d'accéder à votre galerie pour sauvegarder des photos.",
        "ITSAppUsesNonExemptEncryption": false
      }
    },
    android: {
      adaptiveIcon: {
        foregroundImage: "./assets/images/icon-adaptive-foreground.png",
        backgroundColor: "#FFFFFF",
      },
      package: "com.aviprodapp.app",
      permissions: [
        "android.permission.CAMERA",
        "android.permission.READ_EXTERNAL_STORAGE",
        "android.permission.POST_NOTIFICATIONS"
      ],
      versionCode: 25
    },
    web: {
      bundler: "metro",
      output: "static",
      favicon: "./assets/images/icon-prod.png",
      build: {
        babel: {
          include: [
            "@expo/vector-icons"
          ]
        }

      },
      name: "AviprodApp",
      shortName: "Aviprod",
      lang: "fr",
      scope: "/",
      themeColor: "#2196F3",
      description: "Application de gestion d'élevage avicole"
    },
    plugins: [
      [
        "expo-splash-screen",
        {
          "image": "./assets/images/icon-prod.png",
          "resizeMode": "contain",
          "backgroundColor": "#1A535C"
        }
      ],
      [
        "expo-notifications",
        {
          "icon": "./assets/images/icone_notif.png",
          "color": "#ffffff"
        }
      ],
      "expo-router",
      [
        "expo-image-picker",
        {
          "photosPermission": "Cette application a besoin d'accéder à votre galerie pour sélectionner des photos des volailles lors de l'analyse de santé IA.",
          "cameraPermission": "Cette application a besoin d'accéder à votre caméra pour prendre des photos des volailles lors de l'analyse de santé IA."
        }
      ]
    ],
    experiments: {
      typedRoutes: true
    },
    extra: {
      EXPO_PUBLIC_SUPABASE_URL: process.env.EXPO_PUBLIC_SUPABASE_URL,
      EXPO_PUBLIC_SUPABASE_ANON_KEY: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY,
      eas: {
        projectId: "b9b498cc-aacd-4eef-819e-d891f77f87e7",
        build: {
          experimental: {
            ios: {}
          }
        }
      },
    },
    updates: {
      fallbackToCacheTimeout: 0,
      checkAutomatically: "ON_LOAD",
      enabled: true,
      url: "https://u.expo.dev/b9b498cc-aacd-4eef-819e-d891f77f87e7"
    },
    runtimeVersion: {
      policy: "appVersion"
    }
  },
};
