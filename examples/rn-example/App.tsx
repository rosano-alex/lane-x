import { useState } from "react";
import {
  FlatList,
  Pressable,
  SafeAreaView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { StatusBar } from "expo-status-bar";
import { useComputed, usePulse } from "@codigos/lane-x";
import {
  matches,
  query,
  quantity,
  subtotal,
  total,
  unitPrice,
} from "./store";

const money = (n: number) => `$${n.toFixed(2)}`;

export default function App() {
  const qty = usePulse(quantity);
  const price = usePulse(unitPrice);
  const sub = useComputed(() => subtotal.get());
  const grand = useComputed(() => total.get());
  const items = useComputed(() => matches.get());

  // Keep the input value local so typing stays responsive; the pulse
  // only drives the filtered list.
  const [text, setText] = useState("");

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style="auto" />

      <Text style={styles.title}>lane-x on React Native</Text>

      <View style={styles.card}>
        <Text style={styles.label}>Quantity</Text>
        <View style={styles.row}>
          <Pressable
            style={styles.button}
            onPress={() => quantity.set(Math.max(1, qty - 1))}
          >
            <Text style={styles.buttonText}>−</Text>
          </Pressable>
          <Text style={styles.value}>{qty}</Text>
          <Pressable
            style={styles.button}
            onPress={() => quantity.set(qty + 1)}
          >
            <Text style={styles.buttonText}>+</Text>
          </Pressable>
        </View>

        <Text style={styles.label}>Unit price</Text>
        <View style={styles.row}>
          <Pressable
            style={styles.button}
            onPress={() => unitPrice.set(Math.max(0.5, price - 0.5))}
          >
            <Text style={styles.buttonText}>−</Text>
          </Pressable>
          <Text style={styles.value}>{money(price)}</Text>
          <Pressable
            style={styles.button}
            onPress={() => unitPrice.set(price + 0.5)}
          >
            <Text style={styles.buttonText}>+</Text>
          </Pressable>
        </View>

        <Text style={styles.line}>Subtotal {money(sub)}</Text>
        <Text style={styles.total}>Total with tax {money(grand)}</Text>
      </View>

      <TextInput
        style={styles.input}
        placeholder="Filter drinks"
        value={text}
        onChangeText={(next) => {
          setText(next);
          query.set(next);
        }}
        autoCorrect={false}
      />

      <FlatList
        data={items}
        keyExtractor={(item) => item}
        renderItem={({ item }) => (
          <View style={styles.item}>
            <Text style={styles.itemText}>{item}</Text>
          </View>
        )}
        ListEmptyComponent={
          <Text style={styles.empty}>No drinks match “{text}”</Text>
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#f7f5f2", padding: 16 },
  title: { fontSize: 22, fontWeight: "700", marginBottom: 12 },
  card: {
    backgroundColor: "#fff",
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
  },
  label: { fontSize: 13, color: "#666", marginTop: 8 },
  row: { flexDirection: "row", alignItems: "center", gap: 12, marginTop: 4 },
  button: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#1f1f1f",
    alignItems: "center",
    justifyContent: "center",
  },
  buttonText: { color: "#fff", fontSize: 20 },
  value: { fontSize: 18, fontWeight: "600", minWidth: 72, textAlign: "center" },
  line: { marginTop: 12, fontSize: 15 },
  total: { marginTop: 4, fontSize: 17, fontWeight: "700" },
  input: {
    backgroundColor: "#fff",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
    marginBottom: 8,
  },
  item: {
    backgroundColor: "#fff",
    borderRadius: 10,
    padding: 14,
    marginBottom: 6,
  },
  itemText: { fontSize: 16 },
  empty: { textAlign: "center", color: "#888", marginTop: 24 },
});
