import React from 'react';
import { View, Text, TouchableOpacity, ScrollView } from 'react-native';
import * as Updates from 'expo-updates';

// Catches a crash anywhere below it and shows a calm "try again" page instead
// of a blank white screen. Fixed colours on purpose: the theme itself might be
// what failed.
export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    // eslint-disable-next-line no-console
    console.error('FoldD crashed:', error, info?.componentStack);
  }

  reset = () => this.setState({ error: null });

  restart = () => { Updates.reloadAsync().catch(() => this.reset()); };

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    return (
      <View style={{ flex: 1, backgroundColor: '#631324', alignItems: 'center', justifyContent: 'center', padding: 28 }}>
        <Text style={{ fontSize: 44, marginBottom: 12 }}>🧵</Text>
        <Text style={{ color: '#FFF4F0', fontSize: 22, fontWeight: '700', textAlign: 'center' }}>A seam came loose</Text>
        <Text style={{ color: '#F3C9C9', fontSize: 15, textAlign: 'center', marginTop: 10, lineHeight: 22 }}>
          Something went wrong on this screen. Your closet is safe.
        </Text>
        {__DEV__ ? (
          <ScrollView style={{ maxHeight: 140, marginTop: 14, alignSelf: 'stretch' }}>
            <Text style={{ color: '#FFB4B4', fontSize: 12 }}>{String(error?.stack || error)}</Text>
          </ScrollView>
        ) : null}
        <TouchableOpacity onPress={this.reset} accessibilityRole="button"
          style={{ marginTop: 24, backgroundColor: '#FFFFFF', paddingVertical: 13, paddingHorizontal: 28, borderRadius: 999 }}>
          <Text style={{ color: '#631324', fontWeight: '800', fontSize: 16 }}>Try again</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={this.restart} accessibilityRole="button" style={{ marginTop: 14, padding: 8 }}>
          <Text style={{ color: '#F3C9C9', fontSize: 14, textDecorationLine: 'underline' }}>Restart the app</Text>
        </TouchableOpacity>
      </View>
    );
  }
}
