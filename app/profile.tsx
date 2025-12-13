import React, { useState, useEffect } from 'react';
import { View, Text, ScrollView, StyleSheet, TouchableOpacity, Alert, ActivityIndicator, TextInput } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { colors, commonStyles } from '../styles/commonStyles';
import Icon from '../components/Icon';
import { router } from 'expo-router';
import { ensureSupabaseInitialized } from '../config';
import { useAuth } from '../hooks/useAuth';
import { useProfile } from '../contexts/ProfileContext'; // <-- CORRECTION DU CHEMIN D'IMPORTATION
import Button from '../components/Button'; // Assurez-vous que ce chemin est correct
import { smartAlertSystem } from '../src/intelligence/core/SmartAlertSystem'; // Importer le singleton
import { useDataCollector } from '../src/hooks/useDataCollector';

export default function ProfileScreen() {
  const { user } = useAuth();
  // Utiliser le contexte pour obtenir le profil et l'état de chargement.
  // Ces données se mettront à jour automatiquement.
  const { profile, loading: profileLoading } = useProfile();
  const [isEditing, setIsEditing] = useState(false);
  const [editingFullName, setEditingFullName] = useState(''); // Garder les états locaux pour l'édition
  const [editingPhone, setEditingPhone] = useState('');
  const [editingLocation, setEditingLocation] = useState('');
  const [editingFarmName, setEditingFarmName] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const { trackAction } = useDataCollector();
  const [pendingPaymentsCount, setPendingPaymentsCount] = useState(0);
  const [pendingKYCCount, setPendingKYCCount] = useState(0);
  const [avicoins, setAvicoins] = useState(0); // État local pour les avicoins

  useEffect(() => {
    if (profile?.role === 'admin') {
      fetchPendingPaymentsCount();
      fetchPendingKYCCount();
    }
  }, [profile]);

  useEffect(() => {
    loadAvicoins();
  }, [user]);

  const loadAvicoins = async () => {
    if (!user) return;
    try {
      const supabase = await ensureSupabaseInitialized();
      const { data, error } = await supabase
        .from('user_avicoins')
        .select('balance') // La colonne s'appelle 'balance'
        .eq('user_id', user.id)
        .maybeSingle();

      if (error && error.code !== 'PGRST116') {
        console.error('Error loading avicoins:', error);
      } else {
        setAvicoins(data?.balance ?? 0); // Utiliser ?? pour gérer le cas où la balance est 0
      }
    } catch (error) {
      console.error('Error loading avicoins:', error);
    }
  };

  const fetchPendingPaymentsCount = async () => {
    try {
      const supabase = await ensureSupabaseInitialized();
      const { data, error } = await supabase.rpc('get_pending_payment_proofs_count');

      if (error) {
        console.warn('Could not fetch pending payments count:', error.message);
        return;
      }
      setPendingPaymentsCount(data || 0);
    } catch (error) {
      console.warn('Error in fetchPendingPaymentsCount:', error);
    }
  };

  const fetchPendingKYCCount = async () => {
    try {
      const supabase = await ensureSupabaseInitialized();
      const { data, error } = await supabase.rpc('get_pending_kyc_count');

      if (error) {
        console.warn('Could not fetch pending KYC count:', error.message);
        return;
      }
      setPendingKYCCount(data || 0);
    } catch (error) {
      console.warn('Error in fetchPendingKYCCount:', error);
    }
  };

  const handleLogout = async () => {
    Alert.alert(
      'Déconnexion',
      'Êtes-vous sûr de vouloir vous déconnecter?',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Déconnexion',
          style: 'destructive',
          onPress: async () => {
            try {
              // Vider le cache des systèmes intelligents avant la déconnexion
              smartAlertSystem.clearCache();
              // dataCollector.clearCache(); // Si le dataCollector a aussi un cache

              const supabase = await ensureSupabaseInitialized();
              // Forcer la suppression de la session locale pour éviter les erreurs de "refresh token"
              const { error: signOutError } = await supabase.auth.signOut({ scope: 'local' });
              if (signOutError) {
                console.error('Error clearing local session:', signOutError);
              }
              await supabase.auth.signOut();

              // Réinitialiser l'onboarding pour permettre de le revoir
              await AsyncStorage.removeItem('@onboarding_completed');
              await AsyncStorage.removeItem('@user_session');

              router.replace('/welcome');
            } catch (error: any) {
              console.log('Error logging out:', error);
              Alert.alert('Erreur', 'Impossible de se déconnecter');
            }
          },
        },
      ]
    );
  };

  const handleResetOnboarding = async () => {
    Alert.alert(
      "Réinitialiser l'accueil",
      "Êtes-vous sûr ? Vous serez déconnecté et verrez l'écran de bienvenue au prochain démarrage.",
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Réinitialiser',
          style: 'destructive',
          onPress: async () => {
            try {
              await AsyncStorage.removeItem('@onboarding_completed');
              await handleLogout(); // Utilise la fonction de déconnexion existante
            } catch (error) {
              console.error('Error resetting onboarding:', error);
              Alert.alert('Erreur', 'Impossible de réinitialiser l\'accueil.');
            }
          },
        },
      ]
    );
  };

  // --- MODIFICATION : Fonction de sauvegarde généralisée pour tous les champs éditables ---
  const handleSaveProfile = async () => {
    if (!user) return;
    if (!editingFarmName.trim()) {
      Alert.alert('Erreur', 'Le nom de la ferme ne peut pas être vide.');
      return;
    }
    if (!editingFullName.trim()) { // Ajout de la validation pour le nom complet
      Alert.alert('Erreur', 'Le nom complet ne peut pas être vide.');
      return;
    }
    if (!editingPhone.trim()) { // Ajout de la validation pour le téléphone
      Alert.alert('Erreur', 'Le numéro de téléphone ne peut pas être vide.');
      return;
    }

    // Créer l'objet de mise à jour avec toutes les nouvelles valeurs
    const updateData = {
      full_name: editingFullName.trim(),
      phone: editingPhone.trim(),
      location: editingLocation.trim(),
      farm_name: editingFarmName.trim(),
      updated_at: new Date().toISOString(),
    };

    setIsSaving(true);
    try {
      const supabase = await ensureSupabaseInitialized();

      // Vérifier si le profil existe déjà pour cet utilisateur
      const { data: existingProfile, error: fetchError } = await supabase
        .from('profiles')
        .select('id')
        .eq('user_id', user.id)
        .maybeSingle();

      if (fetchError) {
        throw fetchError; // Gérer l'erreur de récupération du profil
      }

      let operationError;
      if (!existingProfile) {
        // Si le profil n'existe pas, le créer
        console.log('📝 Aucun profil trouvé pour l\'utilisateur, création d\'un nouveau profil...');
        const { error } = await supabase
          .from('profiles')
          .insert({ user_id: user.id, ...updateData, created_at: new Date().toISOString(), role: 'user' }); // Assurer le rôle par défaut
        operationError = error;
      } else {
        // Si le profil existe, le mettre à jour
        console.log('📝 Profil trouvé, mise à jour du profil complet...');
        const { error } = await supabase
          .from('profiles')
          .update(updateData) // Utiliser l'objet updateData complet
          .eq('user_id', user.id);
        operationError = error;
      }
 
      if (operationError) {
        throw operationError;
      }

      // Le ProfileContext gère la mise à jour du profil après la modification en base de données.
      setIsEditing(false); // Quitter le mode édition
      Alert.alert('Succès', 'Votre profil a été mis à jour.');
      // Plus besoin de recharger manuellement, le contexte s'en charge !

    } catch (error: any) {
      console.error('Error saving profile:', error);
      Alert.alert('Échec', `Impossible de sauvegarder le profil: ${error.message}`);
    } finally {
      setIsSaving(false);
    }
  };


  if (profileLoading) {
    return (
      <SafeAreaView style={commonStyles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.loadingText}>Chargement du profil...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={commonStyles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Icon name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Profil</Text>
        {/* --- MODIFICATION : Le bouton de l'en-tête gère "Modifier" et "Annuler" --- */}
        {isEditing ? (
          <TouchableOpacity onPress={() => setIsEditing(false)}>
            <Text style={[styles.editButtonText, { color: colors.error }]}>Annuler</Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity onPress={() => {
            setIsEditing(true);
            // Initialiser les champs d'édition avec les valeurs actuelles
            setEditingFullName(profile?.full_name || '');
            setEditingPhone(profile?.phone || '');
            setEditingLocation(profile?.location || '');
            setEditingFarmName(profile?.farm_name || '');
          }}>
            <Text style={styles.editButtonText}>Modifier</Text>
          </TouchableOpacity>
        )}
      </View>

      <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
        {/* Section Informations Personnelles */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Informations Personnelles</Text>

          <View style={styles.infoCard}>
            <View style={styles.infoRow}>
              <Icon name="person" size={20} color={colors.primary} />
              <View style={styles.infoContent}>
                <Text style={styles.infoLabel}>Nom complet</Text>
                {isEditing ? (
                  <TextInput
                    style={styles.editableInfoValue}
                    value={editingFullName}
                    onChangeText={setEditingFullName}
                    placeholder="Votre nom complet"
                  />
                ) : (
                  <Text style={styles.infoValue}>{profile?.full_name || 'Non défini'}</Text>
                )}
              </View>
            </View>

            <View style={styles.infoRow}>
              <Icon name="call" size={20} color={colors.primary} />
              <View style={styles.infoContent}>
                <Text style={styles.infoLabel}>Téléphone</Text>
                {isEditing ? (
                  <TextInput
                    style={styles.editableInfoValue}
                    value={editingPhone}
                    onChangeText={setEditingPhone}
                    placeholder="Votre numéro de téléphone"
                    keyboardType="phone-pad"
                  />
                ) : (
                  <Text style={styles.infoValue}>{profile?.phone || 'Non défini'}</Text>
                )}
              </View>
            </View>

            <View style={styles.infoRow}>
              <Icon name="location" size={20} color={colors.primary} />
              <View style={styles.infoContent}>
                <Text style={styles.infoLabel}>Localisation</Text>
                {isEditing ? (
                  <TextInput
                    style={styles.editableInfoValue}
                    value={editingLocation}
                    onChangeText={setEditingLocation}
                    placeholder="Votre localisation"
                  />
                ) : (
                  <Text style={styles.infoValue}>{profile?.location || 'Non définie'}</Text>
                )}
              </View>
            </View>
          </View>
        </View>

        {/* Section Exploitation */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Exploitation</Text>

          <View style={styles.infoCard}>
            <View style={styles.infoRow}>
              <Icon name="business" size={20} color={colors.primary} />
              <View style={styles.infoContent}>
                <Text style={styles.infoLabel}>Nom de la ferme</Text>
                {isEditing ? (
                  <TextInput
                    style={styles.editableInfoValue}
                    value={editingFarmName}
                    onChangeText={setEditingFarmName}
                    placeholder="Nom de votre ferme"
                  />
                ) : (
                  <Text style={styles.infoValue}>{profile?.farm_name || 'Non défini'}</Text>
                )}
              </View>
            </View>

            <View style={styles.infoRow}>
              <Icon name="card" size={20} color={colors.primary} />
              <View style={styles.infoContent}>
                <Text style={styles.infoLabel}>Rôle</Text>
                <Text style={styles.infoValue}>{profile?.role || 'Utilisateur'}</Text>
              </View>
            </View>
          </View>

          {/* --- NOUVEAU : Bouton de sauvegarde visible uniquement en mode édition --- */}
          {isEditing && (
            <View style={styles.saveButtonContainer}>
              <Button
                title={isSaving ? "Enregistrement..." : "Enregistrer les modifications"}
                onPress={handleSaveProfile}
                disabled={isSaving}
              />
            </View>
          )}
        </View>

        {/* Section Abonnement */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Abonnement & Crédits</Text>

          <View style={styles.infoCard}>
            <View style={styles.infoRow}>
              <Icon name="star" size={20} color={colors.primary} />
              <View style={styles.infoContent}>
                <Text style={styles.infoLabel}>Statut de l'abonnement</Text>
                <Text style={styles.infoValue}>{profile?.subscription_status === 'active' ? 'Pro' : 'Freemium'}</Text>
              </View>
            </View>

            <View style={styles.infoRow}>
              <Icon name="cash" size={20} color={colors.warning} />
              <View style={styles.infoContent}>
                <Text style={styles.infoLabel}>Solde Avicoins</Text>
                <Text style={[styles.infoValue, { color: colors.warning }]}>{avicoins} Avicoins</Text>
              </View>
            </View>
          </View>
        </View>

        {/* Section Administration (pour les admins) */}
        {profile?.role === 'admin' && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Administration</Text>

            <View style={styles.adminCard}>
              <TouchableOpacity style={styles.adminButton} onPress={() => router.push('/admin/manage-ads')}>
                <Icon name="megaphone" size={24} color={colors.white} />
                <Text style={styles.adminButtonText}>Gérer les Publicités</Text>
              </TouchableOpacity>

              <TouchableOpacity style={styles.adminButton} onPress={() => router.push('/admin-driver-validation')}>
                <Icon name="car" size={24} color={colors.white} />
                <Text style={styles.adminButtonText}>Valider les Livreurs</Text>
              </TouchableOpacity>

              <TouchableOpacity style={styles.adminButtonWrapper} onPress={() => router.push('/admin-kyc')}>
                <View style={styles.adminButton}>
                  <Icon name="document" size={24} color={colors.white} />
                  <Text style={styles.adminButtonText}>Gestion KYC</Text>
                </View>
                {pendingKYCCount > 0 && (
                  <View style={styles.badge}><Text style={styles.badgeText}>{pendingKYCCount}</Text></View>
                )}
              </TouchableOpacity>

              <TouchableOpacity style={styles.adminButtonWrapper} onPress={() => router.push('/admin-payment-validation')}>
                <View style={styles.adminButton}>
                  <Icon name="cash" size={24} color={colors.white} />
                  <Text style={styles.adminButtonText}>Valider les Paiements</Text>
                </View>
                {pendingPaymentsCount > 0 && (
                  <View style={styles.badge}>
                    <Text style={styles.badgeText}>{pendingPaymentsCount}</Text>
                  </View>
                )}
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* Boutons d'actions */}
        <View style={styles.section}>
          <TouchableOpacity style={styles.actionButton} onPress={() => {
            // TRACKER L'ACCÈS AUX PARAMÈTRES
            trackAction('settings_accessed', {
              from_screen: 'profile'
            });
            router.push('/settings');
          }}>
            <Icon name="settings" size={20} color={colors.primary} />
            <Text style={styles.actionButtonText}>Paramètres</Text>
            <Icon name="chevron-forward-outline" size={20} color={colors.textSecondary} />
          </TouchableOpacity>

          <TouchableOpacity style={styles.actionButton} onPress={() => {
            // TRACKER L'ACCÈS À LA GESTION D'ABONNEMENT
            trackAction('subscription_management_accessed', {
              current_plan: profile?.subscription_status || 'freemium',
              from_screen: 'profile'
            });
            router.push('/subscription-plans');
          }}>
            <Icon name="card" size={20} color={colors.primary} />
            <Text style={styles.actionButtonText}>Gérer l'abonnement</Text>
            <Icon name="chevron-forward-outline" size={20} color={colors.textSecondary} />
          </TouchableOpacity>

          <TouchableOpacity style={styles.actionButton} onPress={() => {
            // TRACKER L'ACCÈS AU SUPPORT
            trackAction('support_accessed', {
              from_screen: 'profile'
            });
            router.push('/help-support');
          }}>
            <Icon name="help-circle" size={20} color={colors.primary} />
            <Text style={styles.actionButtonText}>Aide & Support</Text>
            <Icon name="chevron-forward-outline" size={20} color={colors.textSecondary} />
          </TouchableOpacity>

          {/* --- NOUVEAU BOUTON --- */}
          <TouchableOpacity style={[styles.actionButton, { marginTop: 16 }]} onPress={handleResetOnboarding}>
            <Icon name="refresh-circle" size={20} color={colors.warning} />
            <Text style={styles.actionButtonText}>Réinitialiser l'accueil</Text>
            <Icon name="chevron-forward-outline" size={20} color={colors.textSecondary} />
          </TouchableOpacity>


        </View>

        {/* Bouton de déconnexion */}
        <View style={styles.logoutSection}>
          <TouchableOpacity style={styles.logoutButton} onPress={() => {
            // TRACKER LA DÉCONNEXION
            trackAction('user_logout', {
              session_duration: 'unknown', // Pourrait être calculé avec un timer
              from_screen: 'profile'
            });
            handleLogout();
          }}>
            <Icon name="log-out" size={20} color={colors.error} />
            <Text style={styles.logoutButtonText}>Se déconnecter</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.bottomPadding} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 20,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  backButton: {
    marginRight: 16,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: colors.text,
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  section: {
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: colors.text,
    marginBottom: 16,
  },
  infoCard: {
    backgroundColor: colors.backgroundAlt,
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
  },
  infoContent: {
    flex: 1,
    marginLeft: 12,
  },
  infoLabel: {
    fontSize: 12,
    color: colors.textSecondary,
    marginBottom: 2,
  },
  infoValue: {
    fontSize: 16,
    color: colors.text,
    fontWeight: '500',
  },
  editButtonText: {
    fontSize: 14,
    color: colors.primary,
    fontWeight: '600',
    paddingHorizontal: 8,
  },
  editableInfoValue: {
    fontSize: 16,
    color: colors.text,
    fontWeight: '500',
    borderBottomWidth: 1,
    borderColor: colors.primary,
    paddingBottom: 2,
  },
  saveButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  saveButtonText: {
    fontSize: 14,
  },
  adminCard: {
    gap: 12,
  },
  adminButtonWrapper: {
    position: 'relative',
  },
  adminButton: {
    backgroundColor: colors.primary,
    borderRadius: 12,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  adminButtonText: {
    color: colors.white,
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 8,
  },
  badge: {
    position: 'absolute',
    top: -8,
    right: -8,
    backgroundColor: colors.error,
    borderRadius: 12,
    width: 24,
    height: 24,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: colors.backgroundAlt,
  },
  badgeText: {
    color: colors.white,
    fontSize: 12,
    fontWeight: 'bold',
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 16,
    paddingHorizontal: 16,
    backgroundColor: colors.backgroundAlt,
    borderRadius: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: colors.border,
  },
  actionButtonText: {
    flex: 1,
    fontSize: 16,
    color: colors.text,
    marginLeft: 12,
  },
  logoutSection: {
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  logoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    backgroundColor: colors.error + '10',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.error + '20',
  },
  logoutButtonText: {
    fontSize: 16,
    color: colors.error,
    fontWeight: '600',
    marginLeft: 8,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 16,
    color: colors.textSecondary,
  },
  bottomPadding: {
    height: 100,
  },
  saveButtonContainer: {
    marginTop: 20,
    paddingHorizontal: 0, // Le padding est déjà géré par la section
  },
});
