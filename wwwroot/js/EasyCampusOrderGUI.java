import java.awt.*;
import java.awt.event.*;

public class EasyCampusOrderGUI extends Frame implements ActionListener {
    private TextField tfCustomer, tfBookQty, tfCoffeeQty, tfCash, tfTotal, tfChange;
    private Checkbox cbBook, cbCoffee;
    private Choice chType;
    private Button btnCompute, btnClear, btnClose;

    public EasyCampusOrderGUI() {
        setTitle("Easy - Campus Order Form");
        setSize(420, 340);
        setLayout(new FlowLayout(FlowLayout.LEFT, 10, 8));

        add(new Label("Customer Name:"));
        tfCustomer = new TextField(22);
        add(tfCustomer);

        cbBook = new Checkbox("Notebook Set (P45.00)");
        tfBookQty = new TextField("0", 5);
        add(cbBook);
        add(new Label("Qty:"));
        add(tfBookQty);

        cbCoffee = new Checkbox("Iced Coffee (P35.00)");
        tfCoffeeQty = new TextField("0", 5);
        add(cbCoffee);
        add(new Label("Qty:"));
        add(tfCoffeeQty);

        add(new Label("Customer Type:"));
        chType = new Choice();
        chType.add("");
        chType.add("Regular Student");
        chType.add("Faculty/Staff");
        chType.add("Scholar (10% Off)");
        add(chType);

        btnCompute = new Button("Compute");
        btnClear = new Button("Clear");
        btnClose = new Button("Close");
        add(btnCompute);
        add(btnClear);
        add(btnClose);

        add(new Label("Cash Tendered:"));
        tfCash = new TextField(10);
        add(tfCash);

        add(new Label("Total Bill:"));
        tfTotal = new TextField(10);
        tfTotal.setEditable(false);
        add(tfTotal);

        add(new Label("Change:"));
        tfChange = new TextField(10);
        tfChange.setEditable(false);
        add(tfChange);

        btnCompute.addActionListener(this);
        btnClear.addActionListener(this);
        btnClose.addActionListener(this);

        addWindowListener(new WindowAdapter() {
            public void windowClosing(WindowEvent e) {
                dispose();
            }
        });

        setVisible(true);
    }

    @Override
    public void actionPerformed(ActionEvent e) {
        Object src = e.getSource();
        if (src == btnClose) {
            dispose();
        } else if (src == btnClear) {
            tfCustomer.setText("");
            cbBook.setState(false);
            cbCoffee.setState(false);
            tfBookQty.setText("0");
            tfCoffeeQty.setText("0");
            chType.select(0);
            tfCash.setText("");
            tfTotal.setText("");
            tfChange.setText("");
        } else if (src == btnCompute) {
            int bookQty = cbBook.getState() ? Integer.parseInt(tfBookQty.getText().trim()) : 0;
            int coffeeQty = cbCoffee.getState() ? Integer.parseInt(tfCoffeeQty.getText().trim()) : 0;
            double total = (bookQty * 45.0) + (coffeeQty * 35.0);

            if ("Scholar (10% Off)".equals(chType.getSelectedItem())) {
                total *= 0.90;
            }
            tfTotal.setText(String.format("%.2f", total));

            if (!tfCash.getText().trim().isEmpty()) {
                double cash = Double.parseDouble(tfCash.getText().trim());
                tfChange.setText(String.format("%.2f", cash - total));
            }
        }
    }

    public static void main(String[] args) {
        new EasyCampusOrderGUI();
    }
}