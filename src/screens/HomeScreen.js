import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function HomeScreen({ navigation }) {
  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.header}>
          <View style={styles.iconBadge}>
            <Ionicons name="document-text" size={30} color="#fff" />
          </View>
          <Text style={styles.title}>AI Proposal Builder Pro</Text>
          <Text style={styles.subtitle}>Win more clients with AI-crafted proposals & pitch videos in seconds</Text>
        </View>

        <TouchableOpacity style={styles.actionCard} onPress={() => navigation.navigate('Proposals', { mode: 'proposal' })}>
          <View style={[styles.actionIcon, { backgroundColor: '#EBF2FF' }]}>
            <Ionicons name="document-text" size={22} color="#4A90E2" />
          </View>
          <View style={styles.actionText}>
            <Text style={styles.actionTitle}>Build a Proposal</Text>
            <Text style={styles.actionDesc}>Professional proposals tailored to any client</Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color="#C7C7CC" />
        </TouchableOpacity>

        <TouchableOpacity style={styles.actionCard} onPress={() => navigation.navigate('Proposals', { mode: 'pitch' })}>
          <View style={[styles.actionIcon, { backgroundColor: '#FFF3E8' }]}>
            <Ionicons name="rocket" size={22} color="#FF9500" />
          </View>
          <View style={styles.actionText}>
            <Text style={styles.actionTitle}>Create a Pitch Deck</Text>
            <Text style={styles.actionDesc}>Investor-ready pitch outlines in seconds</Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color="#C7C7CC" />
        </TouchableOpacity>

        <TouchableOpacity style={styles.actionCard} onPress={() => navigation.navigate('AI Pitch Video')}>
          <View style={[styles.actionIcon, { backgroundColor: '#EBF3FF' }]}>
            <Ionicons name="videocam" size={22} color="#4A90E2" />
          </View>
          <View style={styles.actionText}>
            <Text style={styles.actionTitle}>AI Pitch Video</Text>
            <Text style={styles.actionDesc}>Generate AI avatar video presentations for your proposals</Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color="#C7C7CC" />
        </TouchableOpacity>

        <TouchableOpacity style={styles.actionCard} onPress={() => navigation.navigate('History')}>
          <View style={[styles.actionIcon, { backgroundColor: '#EAFBF0' }]}>
            <Ionicons name="time" size={22} color="#34C759" />
          </View>
          <View style={styles.actionText}>
            <Text style={styles.actionTitle}>Proposal History</Text>
            <Text style={styles.actionDesc}>View and reuse past proposals</Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color="#C7C7CC" />
        </TouchableOpacity>

        <TouchableOpacity style={styles.actionCard} onPress={() => navigation.navigate('Settings')}>
          <View style={[styles.actionIcon, { backgroundColor: '#F0F0F5' }]}>
            <Ionicons name="settings" size={22} color="#8E8E93" />
          </View>
          <View style={styles.actionText}>
            <Text style={styles.actionTitle}>Settings</Text>
            <Text style={styles.actionDesc}>Manage your account and preferences</Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color="#C7C7CC" />
        </TouchableOpacity>

        <View style={styles.tipCard}>
          <Ionicons name="bulb" size={20} color="#4A90E2" />
          <Text style={styles.tipText}>Tip: Include the client's industry and project budget for the most tailored proposal.</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F2F4F8' },
  scroll: { padding: 20, paddingBottom: 40 },
  header: { alignItems: 'center', marginBottom: 28, marginTop: 10 },
  iconBadge: { width: 64, height: 64, borderRadius: 18, backgroundColor: '#4A90E2', justifyContent: 'center', alignItems: 'center', marginBottom: 12 },
  title: { fontSize: 22, fontWeight: 'bold', color: '#1C1C1E', textAlign: 'center' },
  subtitle: { fontSize: 14, color: '#8E8E93', textAlign: 'center', marginTop: 6, paddingHorizontal: 20 },
  actionCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', borderRadius: 16, padding: 16, marginBottom: 14, shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 6, elevation: 2 },
  actionIcon: { width: 44, height: 44, borderRadius: 12, justifyContent: 'center', alignItems: 'center', marginRight: 14 },
  actionText: { flex: 1 },
  actionTitle: { fontSize: 16, fontWeight: '600', color: '#1C1C1E' },
  actionDesc: { fontSize: 12, color: '#8E8E93', marginTop: 2 },
  tipCard: { flexDirection: 'row', backgroundColor: '#EBF2FF', borderRadius: 14, padding: 16, marginTop: 8, gap: 10 },
  tipText: { flex: 1, fontSize: 13, color: '#4A90E2', lineHeight: 18 },
});
