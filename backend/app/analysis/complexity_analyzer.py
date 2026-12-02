
import ast


class ComplexityAnalyzer:

    def __init__(self):
        self.loop_depth = 0
        self.sort_detected = False
        self.logarithmic_detected = False
        self.recursion_detected = False
        self.dynamic_allocation = False
        self.unknown_loop = False
        self.patterns = []

    def format_complexity(self, power, logarithmic):

        if power == 0:
            return "O(log n)" if logarithmic else "O(1)"

        base = "n" if power == 1 else f"n^{power}"

        if logarithmic:
            return f"O({base} log n)"

        return f"O({base})"

    def is_logarithmic_loop(self, node):

        if not isinstance(node, ast.While):
            return False

        condition_names = {
            child.id
            for child in ast.walk(node.test)
            if isinstance(child, ast.Name)
        }

        for statement in node.body:

            if isinstance(statement, ast.AugAssign):

                if (
                    isinstance(statement.target, ast.Name)
                    and statement.target.id in condition_names
                    and isinstance(statement.op, ast.FloorDiv)
                    and isinstance(statement.value, ast.Constant)
                    and isinstance(statement.value.value, int)
                    and statement.value.value > 1
                ):
                    return True

        return False

    def is_fixed_range(self, node):

        if not isinstance(node, ast.For):
            return False

        iterator = node.iter

        return (
            isinstance(iterator, ast.Call)
            and isinstance(iterator.func, ast.Name)
            and iterator.func.id == "range"
            and bool(iterator.args)
            and all(
                isinstance(arg, ast.Constant)
                and isinstance(arg.value, int)
                for arg in iterator.args
            )
        )

    def inspect(self, node, depth=0, log_depth=0,
                function_name=None):

        estimates = [(depth, log_depth)]

        if isinstance(
            node,
            (ast.FunctionDef, ast.AsyncFunctionDef)
        ):

            for statement in node.body:
                estimates.append(
                    self.inspect(
                        statement,
                        0,
                        0,
                        node.name
                    )
                )

            return max(estimates)

        if isinstance(node, (ast.For, ast.While, ast.AsyncFor)):

            fixed = self.is_fixed_range(node)
            logarithmic = self.is_logarithmic_loop(node)

            if logarithmic:

                log_depth += 1
                self.logarithmic_detected = True

                self.patterns.append({
                    "line": node.lineno,
                    "pattern": "Logarithmic loop candidate"
                })

            elif not fixed:

                depth += 1

                if isinstance(node, ast.While):
                    self.unknown_loop = True

                self.patterns.append({
                    "line": node.lineno,
                    "pattern": "Input-dependent loop candidate"
                })

            self.loop_depth = max(self.loop_depth, depth)

            estimates.append((depth, log_depth))

            for statement in node.body:
                estimates.append(
                    self.inspect(
                        statement,
                        depth,
                        log_depth,
                        function_name
                    )
                )

            return max(estimates)

        if isinstance(node, ast.Call):

            name = None

            if isinstance(node.func, ast.Name):
                name = node.func.id

            elif isinstance(node.func, ast.Attribute):
                name = node.func.attr

            if name in ("sort", "sorted"):

                self.sort_detected = True

                estimates.append(
                    (depth + 1, log_depth + 1)
                )

                self.patterns.append({
                    "line": node.lineno,
                    "pattern": "Sorting operation"
                })

            if function_name and name == function_name:

                self.recursion_detected = True

                self.patterns.append({
                    "line": node.lineno,
                    "pattern": "Potential recursive call"
                })

            if name in (
                "append", "extend", "add",
                "insert", "sorted", "list", "set", "dict"
            ):
                self.dynamic_allocation = True

        if isinstance(
            node,
            (ast.ListComp, ast.SetComp, ast.DictComp)
        ):

            self.dynamic_allocation = True

            comp_depth = depth + len(node.generators)

            estimates.append(
                (comp_depth, log_depth)
            )

            self.patterns.append({
                "line": node.lineno,
                "pattern": "Collection comprehension"
            })

        for child in ast.iter_child_nodes(node):

            estimates.append(
                self.inspect(
                    child,
                    depth,
                    log_depth,
                    function_name
                )
            )

        return max(estimates)

    def analyze(self, code: str) -> dict:

        self.__init__()

        try:
            tree = ast.parse(code)

        except SyntaxError:
            return {
                "success": False,
                "message": "Resolve syntax errors first."
            }

        power, log_power = self.inspect(tree)

        if self.recursion_detected or self.unknown_loop:

            time_complexity = "Unknown"

        elif log_power > 1:

            base = "n" if power == 1 else f"n^{power}"
            log_term = f"(log n)^{log_power}"

            time_complexity = (
                f"O({log_term})"
                if power == 0
                else f"O({base} {log_term})"
            )

        else:

            time_complexity = self.format_complexity(
                power,
                log_power > 0
            )

        if self.recursion_detected or self.dynamic_allocation:
            space_complexity = "Unknown - dynamic memory usage"
        else:
            space_complexity = "O(1) candidate"

        suggestions = []

        if self.loop_depth >= 2:

            suggestions.append(
                "Nested loops detected. Consider whether "
                "a hash map, set, or two-pointer approach "
                "could reduce repeated work."
            )

        if self.sort_detected:

            suggestions.append(
                "Check whether sorting is necessary "
                "or can be performed fewer times."
            )

        if self.recursion_detected:

            suggestions.append(
                "Review the recursive recurrence, "
                "base case, and call stack usage."
            )

        if self.unknown_loop:

            suggestions.append(
                "Review how the while-loop condition "
                "changes during each iteration."
            )

        if self.dynamic_allocation:

            suggestions.append(
                "Review how collection sizes grow "
                "with the input size."
            )

        if not suggestions:

            suggestions.append(
                "No obvious optimization opportunity "
                "was detected by the current rules."
            )

        return {
            "success": True,
            "time_complexity": time_complexity,
            "space_complexity": space_complexity,
            "max_loop_depth": self.loop_depth,
            "recursion_detected": self.recursion_detected,
            "sorting_detected": self.sort_detected,
            "patterns": self.patterns,
            "suggestions": suggestions,
            "confidence": "heuristic"
        }
