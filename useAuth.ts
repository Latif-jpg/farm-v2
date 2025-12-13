import { useEffect, useState } from 'react';
import { Slot, useRouter, useSegments } from 'expo-router';
import { supabase } from './config'; // Chemin corrigé pour pointer vers config.ts
import { Session } from '@supabase/supabase-js';
import * as Linking from 'expo-linking';

export function useAuth() {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // 1. Écoute les deep links (URL de retour)
    const subscription = Linking.addEventListener('url', ({ url }) => {
      console.log('🔗 [Deep Link] URL reçue :', url);
      // La librairie Supabase gère l'URL, mais nous la loggons pour le débogage.
      // Vérifions s'il y a une erreur explicite dans l'URL
      try {
        const parsedUrl = new URL(url);
        const error = parsedUrl.searchParams.get('error');
        const errorDescription = parsedUrl.searchParams.get('error_description');
        if (error) {
          console.error(`🚨 [Deep Link Error] Erreur dans l'URL : ${error} - ${errorDescription}`);
        }
      } catch (e) {
        console.error("🚨 [Deep Link Error] Impossible de parser l'URL", e);
      }
    });

    // 2. Récupère la session initiale
    supabase.auth.getSession().then(({ data: { session } }) => {
      console.log('🔍 [Session Check] Session initiale :', session ? 'trouvée' : 'absente');
      setSession(session);
      setLoading(false);
    });

    // 3. Écoute les changements d'état d'authentification
    const { data: { subscription: authSubscription } } = supabase.auth.onAuthStateChange(
      (event, session) => {
        // LOG AMÉLIORÉ ICI
        console.log(`🔔 [Auth State Change] Événement : ${event}`, session ? 'Session présente' : 'Session absente');
        setSession(session);
      }
    );

    // Nettoyage des écouteurs
    return () => {
      subscription.remove();
      authSubscription.unsubscribe();
    };
  }, []);

  return { session, loading };
}