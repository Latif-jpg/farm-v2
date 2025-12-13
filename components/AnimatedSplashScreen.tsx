import React, { useEffect } from 'react';
import { StyleSheet } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  runOnJS,
  withDelay
} from 'react-native-reanimated';
import { colors } from '../styles/commonStyles';

interface AnimatedSplashScreenProps {
  onAnimationFinish: () => void;
}
/**
 * Un écran de démarrage simple qui affiche le logo, attend un peu,
 * puis disparaît en fondu.
 */
export default function AnimatedSplashScreen({ onAnimationFinish }: AnimatedSplashScreenProps) {
  const opacity = useSharedValue(1);

  useEffect(() => {
    // Après une pause de 1500ms, on fait disparaître l'écran en fondu.
    opacity.value = withDelay(1500, withTiming(0, { duration: 500 }, (isFinished) => {
      if (isFinished) {
        // Une fois l'animation terminée, on appelle la fonction pour afficher l'app.
        runOnJS(onAnimationFinish)();
      }
    }));
  }, []);

  const animatedStyle = useAnimatedStyle(() => {
    return {
      opacity: opacity.value,
    };
  });

  return (
    <Animated.View style={[styles.container, animatedStyle]}>
      <Animated.Image
        source={require('../assets/images/icon-prod.png')}
        style={styles.image}
        resizeMode="contain"
      />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background, // Fond blanc, identique à celui de l'app
  },
  image: {
    width: 200,
    height: 200,
  },
});
