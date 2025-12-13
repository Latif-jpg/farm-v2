import React, { useEffect, useCallback } from 'react';
import { View, StyleSheet, Image } from 'react-native';
import * as SplashScreen from 'expo-splash-screen'; // Import SplashScreen
import Animated, {
    useSharedValue,
    useAnimatedStyle,
    withTiming,
    withDelay,
    runOnJS,
    interpolate,
} from 'react-native-reanimated';

interface StartupAnimationProps {
    onAnimationFinish: () => void;
}

export default function StartupAnimation({ onAnimationFinish }: StartupAnimationProps) {
    const progress = useSharedValue(0);

    useEffect(() => {
        const hideSplash = async () => {
            try {
                await SplashScreen.hideAsync();
            } catch (e) {
                console.warn('Erreur lors du masquage du splash screen:', e);
            }
        };

        hideSplash();

        // L'animation dure 3 secondes au total
        progress.value = withDelay(
            500, // Petite pause au début
            withTiming(1, { duration: 2500 }, (isFinished) => {
                if (isFinished) {
                    runOnJS(onAnimationFinish)();
                }
            })
        );
    }, []);

    // Animation pour le titre principal
    const titleStyle = useAnimatedStyle(() => {
        const opacity = interpolate(progress.value, [0, 0.4], [0, 1], 'clamp'); // Apparaît dans les 40% du début
        const translateY = interpolate(progress.value, [0, 0.4], [20, 0], 'clamp');
        return {
            opacity,
            transform: [{ translateY }],
        };
    });

    // Animation pour le slogan (apparition en fondu)
    const sloganStyle = useAnimatedStyle(() => {
        const opacity = interpolate(progress.value, [0.5, 0.9], [0, 1], 'clamp'); // Apparaît dans la 2ème moitié
        const translateY = interpolate(progress.value, [0.5, 0.9], [20, 0], 'clamp');
        return {
            opacity,
            transform: [{ translateY }],
        };
    });

    return (
        <View style={styles.container}>
            <Image
                source={require('../assets/images/icon-prod.png')}
                style={styles.logo}
            />
            <Animated.Text style={[styles.title, titleStyle]}>
                Bienvenue sur Aviprod, votre gestionnaire d'élevage
            </Animated.Text>
            <Animated.Text style={[styles.slogan, sloganStyle]}>
                Votre élevage, notre priorité.
            </Animated.Text>
        </View>
    );
}
const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#1A535C', // Même couleur que le splash natif
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 20,
    },
    logo: {
        width: 150,
        height: 150,
        resizeMode: 'contain',
        marginBottom: 30, // Espace entre le logo et le texte
    },
    title: {
        fontSize: 24,
        fontWeight: 'bold',
        color: '#FFFFFF',
        textAlign: 'center',
    },
    slogan: {
        fontSize: 20,
        fontWeight: '500',
        color: '#FFFFFF',
        marginTop: 20,
        textAlign: 'center',
    },
});