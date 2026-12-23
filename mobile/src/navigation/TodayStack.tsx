import React from 'react';
import { createStackNavigator } from '@react-navigation/stack';
import { TodayStackParamList } from './types';
import TodayScreen from '../screens/TodayScreen';
import ReadingsScreen from '../screens/ReadingsScreen';
import ReadingDetailScreen from '../screens/ReadingDetailScreen';
import QuizScreen from '../screens/QuizScreen';
import ResultsScreen from '../screens/ResultsScreen';
import DayResultsScreen from '../screens/DayResultsScreen';
import ActivityListScreen from '../screens/ActivityListScreen';
import ActivityDetailScreen from '../screens/ActivityDetailScreen';
import { useTheme } from '../theme';

const Stack = createStackNavigator<TodayStackParamList>();

export default function TodayStack() {
  const { colors } = useTheme();

  return (
    <Stack.Navigator
      screenOptions={{
        headerTitleAlign: 'left',
        headerTitleStyle: { fontSize: 18, fontWeight: '600', color: colors.textPrimary },
        headerStyle: { backgroundColor: colors.background },
        headerShadowVisible: false,
        headerTintColor: colors.primary,
      }}
    >
      <Stack.Screen name="Today" component={TodayScreen} options={{ title: 'Lectura de hoy' }} />
      <Stack.Screen name="ReadingsList" component={ReadingsScreen} options={{ title: 'Lecturas' }} />
      <Stack.Screen name="ActivityList" component={ActivityListScreen} options={{ title: 'Actividades' }} />
      <Stack.Screen name="ActivityDetail" component={ActivityDetailScreen} options={{ title: 'Actividad' }} />
      <Stack.Screen name="ReadingDetail" component={ReadingDetailScreen} options={{ title: 'Lectura' }} />
      <Stack.Screen name="Quiz" component={QuizScreen} options={{ title: 'Preguntas' }} />
      <Stack.Screen name="Results" component={ResultsScreen} options={{ title: 'Resultados', headerLeft: () => null }} />
      <Stack.Screen name="DayResults" component={DayResultsScreen} options={{ title: 'Resultados' }} />
    </Stack.Navigator>
  );
}
