import { fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import Stack from 'expo-router/stack';

import HomeScreen from '@/app/(tabs)/index';
import GroupsScreen from '@/app/(tabs)/groups';
import CreateGroupScreen from '@/app/groups/new';
import GroupDetailsScreen from '@/app/groups/[groupId]/index';
import SplitBillScreen from '@/app/groups/[groupId]/split';
import SettleUpScreen from '@/app/groups/[groupId]/settle';
import ReceiptScreen from '@/app/groups/[groupId]/receipt';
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
  'groups/[groupId]/receipt': ReceiptScreen,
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

  it('splits a receipt by items, charging add-ons to whoever had the dish', async () => {
    await renderRouter(routes, { initialUrl: '/groups/new' });
    await fireEvent.changeText(await screen.findByTestId('group-name-input'), 'Burger night');
    await fireEvent.changeText(screen.getByTestId('member-name-input'), 'Ana');
    await fireEvent.press(screen.getByTestId('add-member'));
    await fireEvent.press(screen.getByTestId('create-group-submit'));
    await fireEvent.press(await screen.findByTestId('itemize-bill'));

    // Step 1: items. Truffle fries 6.00 + mayo 1.50 + extra cheese 2.00, burger 14.00
    await fireEvent.changeText(await screen.findByTestId('receipt-description'), 'Burger Bar');
    await fireEvent.changeText(screen.getByTestId('item-name-0'), 'Truffle fries');
    await fireEvent.changeText(screen.getByTestId('item-price-0'), '6.00');
    await fireEvent.press(screen.getByTestId('add-addon-0'));
    await fireEvent.changeText(screen.getByTestId('addon-name-0-0'), 'Mayo');
    await fireEvent.changeText(screen.getByTestId('addon-price-0-0'), '1.50');
    await fireEvent.press(screen.getByTestId('add-addon-0'));
    await fireEvent.changeText(screen.getByTestId('addon-name-0-1'), 'Extra cheese');
    await fireEvent.changeText(screen.getByTestId('addon-price-0-1'), '2');
    await fireEvent.press(screen.getByTestId('add-item'));
    await fireEvent.changeText(screen.getByTestId('item-name-1'), 'Burger');
    await fireEvent.changeText(screen.getByTestId('item-price-1'), '14');
    expect(screen.getByTestId('receipt-total')).toHaveTextContent('$23.50');
    // Finished items collapse into a compact row; tapping one opens it again.
    expect(screen.getByTestId('item-row-0')).toHaveTextContent(/Truffle fries.*Mayo.*\$9\.50/);
    await fireEvent.press(screen.getByTestId('item-done-1'));
    expect(screen.queryByTestId('item-name-1')).toBeNull();
    await fireEvent.press(screen.getByTestId('item-row-0'));
    expect(screen.getByTestId('item-name-0')).toHaveDisplayValue('Truffle fries');
    await fireEvent.press(screen.getByTestId('receipt-next'));

    // Step 2: nothing claimed yet, so saving is blocked
    expect(await screen.findByTestId('receipt-save')).toBeDisabled();
    const [fries, burger] = screen.getAllByTestId(/^claim-/);
    await fireEvent.press(fries); // "You" is choosing by default
    const ana = screen.getAllByTestId(/^chooser-/)[1];
    await fireEvent.press(ana);
    await fireEvent.press(burger);
    expect(screen.getByTestId('person-total-me')).toHaveTextContent(/Items \$9\.50/);
    expect(screen.getByTestId('active-summary')).toHaveTextContent(/Ana.*1 item picked.*\$14\.00/);
    expect(screen.getAllByText('$14.00').length).toBeGreaterThan(0);
    await fireEvent.press(screen.getByTestId('receipt-save'));

    // Back on the group: you paid 23.50 and had 9.50, so Ana owes you 14.00
    expect(await screen.findByText('Burger Bar')).toBeOnTheScreen();
    expect(screen.getByText("You're owed")).toBeOnTheScreen();
    expect(screen.getAllByText('$14.00').length).toBeGreaterThan(0);
  });
});
