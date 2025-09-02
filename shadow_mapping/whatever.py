import numpy as np


def cost_function(T_o):
    V = 50 / (T_o - 20)
    A = 5833.3 / (330 - 2 * T_o)
    U = 35 * A + 208 * V
    return U
# Golden Section Search Implementation
def golden_search(func, a, b, tol=1e-5):
    gr = (np.sqrt(5) + 1) / 2
    c = b - (b - a) / gr
    d = a + (b - a) / gr
    for i in range(6):
        if func(c) < func(d): 
            b=d 
        else:
            a=c
    c = b - (b - a) / gr 
    d = a + (b - a) / gr
    return (b + a) / 2
# Perform the Golden Search
T_opt_golden = golden_search(cost_function, 40, 100)
# Calculate the optimal values for V, A, and U based on T_opt_golden
V_opt_golden = 50 / (T_opt_golden - 20)
A_opt_golden = 5833.3 / (330 - 2 * T_opt_golden)
U_opt_golden = 35 * A_opt_golden + 208 * V_opt_golden
print("Golden Search Results:")
print(f"Optimal T_o: {T_opt_golden:.5f}")
print(f"Optimal V: {V_opt_golden:.5f}")
print(f"Optimal A: {A_opt_golden:.5f}")
print(f"Minimum Cost U: {U_opt_golden:.5f}")