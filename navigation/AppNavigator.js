import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';

import HomeScreen from '../screens/HomeScreen';
import FindScreen from '../screens/FindScreen';
import MyFindsScreen from '../screens/MyFindsScreen';
import HowItWorksScreen from '../screens/HowItWorksScreen';
import LogScreen from '../screens/LogScreen';
import EstimateScreen from '../screens/EstimateScreen';
import ItemScreen from '../screens/ItemScreen';
import FlipBotScreen from '../screens/FlipBotScreen';
import SettingsScreen from '../screens/SettingsScreen';

const Stack = createNativeStackNavigator();

export default function AppNavigator() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false, contentStyle: { backgroundColor: '#001f3f' } }}>
      <Stack.Screen name="Home" component={HomeScreen} />
      <Stack.Screen name="Find" component={FindScreen} />
      <Stack.Screen name="Log" component={LogScreen} />
      <Stack.Screen name="Estimate" component={EstimateScreen} />
      <Stack.Screen name="Item" component={ItemScreen} />
      <Stack.Screen name="MyFinds" component={MyFindsScreen} />
      <Stack.Screen name="FlipBot" component={FlipBotScreen} />
      <Stack.Screen name="HowItWorks" component={HowItWorksScreen} />
      <Stack.Screen name="Settings" component={SettingsScreen} />
    </Stack.Navigator>
  );
}
