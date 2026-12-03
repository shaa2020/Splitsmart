import { fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import Stack from 'expo-router/stack';

import HomeScreen from '@/app/(tabs)/index';
import GroupsScreen from '@/app/(tabs)/groups';
import CreateGroupScreen from '@/app/groups/new';
import GroupDetailsScreen from '@/app/groups/[groupId]/index';
import SplitBillScreen from '@/app/groups/[groupId]/split';
import SettleUpScreen from '@/app/groups/[groupId]/settle';
import { GroupsProvider } from '@/features/groups';
import { ThemeProvider } from '@/theme';

function TestLayout() {
  return (
    <ThemeProvider>
      <GroupsProvider persist={false}>
        <Stack />
      </GroupsProvider>
    </ThemeProvider>
  );
}

const routes = {
  _layout: TestLayout,
  index: HomeScreen,
  groups: GroupsScreen,
  'groups/new': CreateGroupScreen,
  'groups/[groupId]/index': GroupDetailsScreen,
  'groups/[groupId]/split': SplitBillScreen,
  'groups/[groupId]/settle': SettleUpScreen,
};

describe('core flow', () => {
  it('creates a group, splits a bill and records a settlement', async () => {
    await renderRouter(routes, { initialUrl: '/' });

    // Empty dashboard → create a group
    await fireEvent.press(screen.getAllByRole('button', { name: 'Create a group' })[0]);
    expect(await screen.findByTestId('group-name-input')).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByTestId('group-name-input'), 'Weekend away');
    await fireEvent.changeText(screen.getByTestId('member-name-input'), 'Ana');
    await fireEvent.press(screen.getByTestId('add-member'));
    await fireEvent.press(screen.getByTestId('create-group-submit'));

    // Group details
    expect(await screen.findByTestId('add-expense')).toBeOnTheScreen();
    expect(screen.getAllByText('Weekend away').length).toBeGreaterThan(0);
    await fireEvent.press(screen.getByTestId('add-expense'));

    // Split a 50.00 bill equally between You and Ana
    expect(await screen.findByTestId('amount-input')).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByTestId('amount-input'), '50');
    await fireEvent.changeText(screen.getByTestId('description-input'), 'Groceries');
    await fireEvent.press(screen.getByTestId('save-expense'));

    // Back on the group: you paid, so you're owed 25.00
    expect(await screen.findByText('Groceries')).toBeOnTheScreen();
    expect(screen.getByText("You're owed")).toBeOnTheScreen();
    expect(screen.getAllByText('$25.00').length).toBeGreaterThan(0);

    // Settle up: record Ana's payment
    await fireEvent.press(screen.getByRole('button', { name: 'Settle up' }));
    await fireEvent.press(await screen.findByTestId('record-payment'));
    await fireEvent.press(screen.getByTestId('confirm-record-payment'));
    expect(await screen.findByText('Payment recorded')).toBeOnTheScreen();
    await waitFor(() => expect(screen.getByText('Everyone is settled up')).toBeOnTheScreen());
  });

  it('blocks saving an expense without an amount', async () => {
    await renderRouter(routes, { initialUrl: '/groups/new' });
    await fireEvent.changeText(await screen.findByTestId('group-name-input'), 'Solo');
    await fireEvent.press(screen.getByTestId('create-group-submit'));
    await fireEvent.press(await screen.findByTestId('add-expense'));
    await fireEvent.press(await screen.findByTestId('save-expense'));
    expect(await screen.findByText('Enter the bill amount')).toBeOnTheScreen();
    expect(screen.getByText('Add a short description')).toBeOnTheScreen();
  });
});
